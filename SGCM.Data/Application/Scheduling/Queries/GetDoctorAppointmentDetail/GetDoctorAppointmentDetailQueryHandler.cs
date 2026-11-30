using FluentValidation;
using Microsoft.Extensions.Options;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;
using SGCM.Data.Domain.Scheduling.Appointments;

namespace SGCM.Data.Application.Scheduling.Queries.GetDoctorAppointmentDetail;

/// <summary>
/// Devuelve el detalle de una cita del médico de la sesión, en cualquier estado. Una cita de otro médico responde
/// como inexistente para no revelar citas ajenas. Las acciones permitidas las decide el agregado, no el lector, así que
/// la cita se carga una vez que el lector confirmó que es del médico.
/// </summary>
internal sealed class GetDoctorAppointmentDetailQueryHandler(
    ICurrentUser currentUser,
    IActiveDoctorReader doctorReader,
    IDoctorScheduleReader reader,
    IAppointmentRepository appointmentRepository,
    IDateTimeProvider clock,
    IOptions<SchedulingOptions> schedulingOptions,
    IValidator<GetDoctorAppointmentDetailQuery> validator) : IQueryHandler<GetDoctorAppointmentDetailQuery, DoctorAppointmentDetailDto>
{
    public async Task<Result<DoctorAppointmentDetailDto>> HandleAsync(
        GetDoctorAppointmentDetailQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var validation = await validator.ValidateAsync(query, cancellationToken);
        if (!validation.IsValid)
        {
            var failure = validation.Errors[0];
            return Error.Validation(failure.ErrorCode, failure.ErrorMessage);
        }

        if (!currentUser.IsAuthenticated || !currentUser.IsInRole(UserRole.Doctor)) return DoctorErrors.NotFound;
        var doctorId = await doctorReader.FindActiveDoctorIdByUserIdAsync(currentUser.UserId, cancellationToken);
        if (doctorId is null) return DoctorErrors.NotFound;

        var data = await reader.GetDetailAsync(doctorId.Value, query.AppointmentId, cancellationToken);
        if (data is null) return AppointmentErrors.NotFound;

        // Solo falla si la cita desaparece entre las dos lecturas.
        var appointment = await appointmentRepository.GetByIdAsync(query.AppointmentId, cancellationToken);
        if (appointment is null) return AppointmentErrors.NotFound;

        var allowedActions = appointment.GetAllowedActions(
            AppointmentParticipant.Doctor, clock.UtcNow, schedulingOptions.Value.ToAppointmentRules());

        return DoctorAppointmentDetailDto.From(data, allowedActions);
    }
}
