using Microsoft.Extensions.Options;
using NSubstitute;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.Scheduling;
using SGCM.Data.Application.Scheduling.Queries.GetDoctorAppointmentDetail;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;
using SGCM.Data.Domain.Scheduling.Appointments;
using SGCM.Test.Common.Fakes;
using SGCM.Test.Common.Mothers;
using Shouldly;

namespace SGCM.Test.Unit.Application.Scheduling;

public sealed class GetDoctorAppointmentDetailQueryHandlerTests
{
    private const int UserId = 42;
    private const int DoctorId = 7;
    private const int AppointmentId = 90;
    private const int HoursBeforeStart = 72;
    private const int HoursIntoTheAppointment = 1;

    private static readonly DateTimeOffset StartsAt = AppointmentMother.StartsAt;

    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly IActiveDoctorReader _doctors = Substitute.For<IActiveDoctorReader>();
    private readonly IDoctorScheduleReader _reader = Substitute.For<IDoctorScheduleReader>();
    private readonly IAppointmentRepository _appointments = Substitute.For<IAppointmentRepository>();
    private readonly FakeDateTimeProvider _clock = new();

    public GetDoctorAppointmentDetailQueryHandlerTests()
    {
        _currentUser.IsAuthenticated.Returns(true);
        _currentUser.IsInRole(UserRole.Doctor).Returns(true);
        _currentUser.UserId.Returns(UserId);
        _doctors.FindActiveDoctorIdByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns(DoctorId);
        _clock.UtcNow = StartsAt.AddHours(-HoursBeforeStart);
        GivenAppointment(AppointmentStatus.Pending);
    }

    [Fact]
    public async Task Devuelve_el_motivo_y_el_contacto_del_paciente_de_una_cita_propia()
    {
        var result = await Handle(AppointmentId);

        result.IsSuccess.ShouldBeTrue();
        result.Value.ReasonForVisit.ShouldBe("Dolor de pecho");
        result.Value.PatientPhoneNumber.ShouldBe("8095550100");
        result.Value.PatientEmail.ShouldBe("maria@correo.com");
        result.Value.AppointmentId.ShouldBe(AppointmentId);
    }

    [Fact]
    public async Task Una_cita_pendiente_trae_las_acciones_del_agregado_y_el_plazo_de_confirmacion()
    {
        var result = await Handle(AppointmentId);

        var allowed = result.Value.AllowedActions;
        allowed.Actions.ShouldBe(new[]
        {
            AppointmentAction.Cancel, AppointmentAction.Reschedule, AppointmentAction.Confirm, AppointmentAction.Reject
        });
        allowed.ConfirmationDeadline.ShouldBe(StartsAt.AddHours(-AppointmentMother.ConfirmationDeadlineHours));
        allowed.TimeUntilConfirmationDeadline.ShouldBe(
            TimeSpan.FromHours(HoursBeforeStart - AppointmentMother.ConfirmationDeadlineHours));
        allowed.RequiresExtendedCancellationReason.ShouldBeFalse();
    }

    [Fact]
    public async Task Una_cita_confirmada_que_ya_empezo_ofrece_el_registro_clinico_y_el_recordatorio()
    {
        GivenAppointment(AppointmentStatus.Confirmed);
        _clock.UtcNow = StartsAt.AddHours(HoursIntoTheAppointment);

        var result = await Handle(AppointmentId);

        result.Value.AllowedActions.Actions.ShouldBe(new[]
        {
            AppointmentAction.Cancel, AppointmentAction.Extend, AppointmentAction.Complete,
            AppointmentAction.RecordMedicalHistory, AppointmentAction.ScheduleReminder
        });
    }

    [Theory]
    [InlineData(AppointmentStatus.Rejected)]
    [InlineData(AppointmentStatus.Cancelled)]
    public async Task Una_cita_en_estado_final_sin_atender_se_ve_sin_acciones(AppointmentStatus status)
    {
        GivenAppointment(status);

        var result = await Handle(AppointmentId);

        result.IsSuccess.ShouldBeTrue();
        result.Value.Status.ShouldBe(status);
        result.Value.AllowedActions.Actions.ShouldBeEmpty();
    }

    [Fact]
    public async Task Una_cita_completada_se_ve_y_ofrece_el_recordatorio_y_el_registro_clinico()
    {
        GivenAppointment(AppointmentStatus.Completed);
        _clock.UtcNow = StartsAt.AddHours(HoursIntoTheAppointment);

        var result = await Handle(AppointmentId);

        result.Value.AllowedActions.Actions.ShouldBe(new[]
        {
            AppointmentAction.RecordMedicalHistory, AppointmentAction.ScheduleReminder
        });
    }

    [Fact]
    public async Task Una_cita_de_otro_medico_o_inexistente_responde_cita_no_encontrada()
    {
        _reader.GetDetailAsync(DoctorId, 91, Arg.Any<CancellationToken>()).Returns((DoctorAppointmentDetailData?)null);

        var result = await Handle(91);

        result.Error.ShouldBe(AppointmentErrors.NotFound);
        result.Error.Type.ShouldBe(ErrorType.NotFound);
        await _appointments.DidNotReceive().GetByIdAsync(Arg.Any<int>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Un_identificador_invalido_se_rechaza_sin_leer()
    {
        (await Handle(0)).Error.Code.ShouldBe("Appointment.InvalidId");
        _reader.ReceivedCalls().ShouldBeEmpty();
    }

    [Fact]
    public async Task Un_usuario_que_no_es_medico_activo_no_ve_detalles()
    {
        _doctors.FindActiveDoctorIdByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((int?)null);

        (await Handle(AppointmentId)).Error.ShouldBe(DoctorErrors.NotFound);
        _reader.ReceivedCalls().ShouldBeEmpty();
    }

    private void GivenAppointment(AppointmentStatus status)
    {
        var data = new DoctorAppointmentDetailData(
            AppointmentId, 3, "María Pérez", "8095550100", "maria@correo.com", 5, "Cardiología",
            StartsAt, StartsAt.AddHours(2), new DateOnly(2027, 1, 12), new TimeOnly(9, 0), new TimeOnly(11, 0),
            status, false, "Dolor de pecho");
        _reader.GetDetailAsync(DoctorId, AppointmentId, Arg.Any<CancellationToken>()).Returns(data);
        _appointments.GetByIdAsync(AppointmentId, Arg.Any<CancellationToken>()).Returns(AppointmentMother.InStatus(status));
    }

    private Task<Result<DoctorAppointmentDetailDto>> Handle(int appointmentId) =>
        new GetDoctorAppointmentDetailQueryHandler(
            _currentUser, _doctors, _reader, _appointments, _clock, CreateOptions(), new GetDoctorAppointmentDetailQueryValidator())
            .HandleAsync(new GetDoctorAppointmentDetailQuery(appointmentId), CancellationToken.None);

    private static IOptions<SchedulingOptions> CreateOptions() => Options.Create(new SchedulingOptions
    {
        PatientCancellationDeadlineHours = AppointmentMother.PatientCancellationDeadlineHours,
        PatientRescheduleDeadlineHours = AppointmentMother.PatientRescheduleDeadlineHours,
        ConfirmationDeadlineHours = AppointmentMother.ConfirmationDeadlineHours,
        DoctorLateCancellationThresholdHours = AppointmentMother.ShortNoticeThresholdHours,
        DoctorLateCancellationMinimumWords = AppointmentMother.ShortNoticeMinimumWords
    });
}
