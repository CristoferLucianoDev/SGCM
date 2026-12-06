using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;
using SGCM.Data.Domain.People.InsuranceProviders;
using SGCM.Data.Domain.People.Patients;
using SGCM.Data.Domain.People.Specialties;
using SGCM.Data.Domain.Scheduling.Appointments;
using SGCM.Data.Domain.Scheduling.Availability;
using SGCM.Data.Domain.Scheduling.Calendar;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Data.Infrastructure.Persistence.Interceptors;
using Shouldly;

namespace SGCM.Test.Unit.Infrastructure;

public class UnitOfWorkConflictTests
{
    [Fact]
    public async Task SaveChangesAsync_traduce_solo_el_conflicto_de_especialidades_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23505", "uq_specialty_name", "people", "specialty");
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(SpecialtyErrors.NameAlreadyInUse);
        conflict.Error.Code.ShouldBe("Specialty.NameAlreadyInUse");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_perfil_de_paciente_duplicado_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23505", "uq_patient_user_id", "people", "patient");
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(PatientErrors.ProfileAlreadyExists);
        conflict.Error.Code.ShouldBe("Patient.ProfileAlreadyExists");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_nombre_de_proveedor_de_seguros_duplicado_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23505", "uq_insurance_provider_name", "people", "insurance_provider");
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(InsuranceProviderErrors.NameAlreadyInUse);
        conflict.Error.Code.ShouldBe("InsuranceProvider.NameAlreadyInUse");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_dia_de_calendario_ya_revisado_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23505", "uq_calendar_day_calendar_date", "scheduling", "calendar_day");
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(CalendarDayErrors.AlreadyChecked);
        conflict.Error.Code.ShouldBe("CalendarDay.AlreadyChecked");
        conflict.Error.Description.ShouldBe("El día ya fue revisado.");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_traslape_de_bloques_del_medico_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23P01", "ex_doctor_availability_no_overlap", "scheduling", "doctor_availability");
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(DoctorAvailabilityErrors.Overlap);
        conflict.Error.Code.ShouldBe("Availability.Overlap");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_la_cita_fuera_del_bloque_del_trigger_y_conserva_la_causa()
    {
        // El trigger informa solo el nombre de la regla: esquema y tabla llegan nulos.
        var postgres = CreatePostgresException("23514", "tg_appointment_within_block", null, null);
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(AppointmentErrors.SlotUnavailable);
        conflict.Error.Code.ShouldBe("Appointment.SlotUnavailable");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_registro_clinico_de_una_cita_no_iniciada_del_trigger()
    {
        var postgres = CreatePostgresException("23514", "tg_medical_record_appointment_started", null, null);
        var original = new DbUpdateException("Error de prueba.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(AppointmentErrors.ClinicalRecordNotStarted);
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
    }

    [Theory]
    [InlineData("23505", "tg_appointment_within_block", null, null)]
    [InlineData("23P01", "tg_appointment_within_block", null, null)]
    [InlineData("23514", "tg_appointment_doctor_active", null, null)]
    [InlineData("23514", "tg_appointment_within_block", "scheduling", "doctor_availability")]
    public async Task SaveChangesAsync_propaga_sin_traducir_otras_violaciones_de_triggers(
        string sqlState, string? constraint, string? schema, string? table)
    {
        var original = new DbUpdateException("Error de prueba.", CreatePostgresException(sqlState, constraint, schema, table));

        var actual = await Should.ThrowAsync<DbUpdateException>(() => SaveThrowingAsync(original));

        actual.ShouldBeSameAs(original);
    }

    [Theory]
    [InlineData("23505", "ex_doctor_availability_no_overlap", "scheduling", "doctor_availability")]
    [InlineData("23P01", "ex_doctor_availability_no_overlap", "people", "doctor_availability")]
    [InlineData("23P01", "ex_doctor_availability_no_overlap", "scheduling", "appointment")]
    [InlineData("23P01", "otra_exclusion", "scheduling", "doctor_availability")]
    [InlineData("23P01", "uq_specialty_name", "people", "specialty")]
    [InlineData("23505", "uq_calendar_day_calendar_date", "people", "calendar_day")]
    [InlineData("23505", "uq_calendar_day_calendar_date", "scheduling", "appointment")]
    [InlineData("23514", "ck_calendar_day_holiday_name", "scheduling", "calendar_day")]
    [InlineData("23P01", "uq_calendar_day_calendar_date", "scheduling", "calendar_day")]
    [InlineData("23505", "uq_calendar_day_calendar_date", null, "calendar_day")]
    [InlineData("23514", "ck_doctor_availability_on_hour", "scheduling", "doctor_availability")]
    [InlineData("23503", "fk_doctor_availability_doctor_availability_series", "scheduling", "doctor_availability")]
    [InlineData("23P01", null, "scheduling", "doctor_availability")]
    public async Task SaveChangesAsync_propaga_sin_traducir_otras_violaciones_de_disponibilidad(
        string sqlState, string? constraint, string? schema, string? table)
    {
        var original = new DbUpdateException("Error de prueba.", CreatePostgresException(sqlState, constraint, schema, table));

        var actual = await Should.ThrowAsync<DbUpdateException>(() => SaveThrowingAsync(original));

        actual.ShouldBeSameAs(original);
    }

    [Theory]
    [InlineData("23505", "uq_doctor_license_number", "app", "doctor")]
    [InlineData("23505", "uq_doctor_license_number", "people", "patient")]
    [InlineData("23505", "uq_doctor_user_id", "app", "doctor")]
    [InlineData("23505", "uq_doctor_user_id", "people", "patient")]
    [InlineData("23503", "uq_doctor_user_id", "people", "doctor")]
    [InlineData("23505", "otro_indice", "people", "doctor")]
    [InlineData("23503", "uq_doctor_license_number", "people", "doctor")]
    [InlineData("23503", "fk_doctor_municipality", "people", "doctor")]
    [InlineData("23505", "uq_insurance_provider_name", "app", "insurance_provider")]
    [InlineData("23505", "uq_insurance_provider_name", "people", "specialty")]
    [InlineData("23503", "uq_insurance_provider_name", "people", "insurance_provider")]
    [InlineData("23505", "uq_specialty_name", "people", "insurance_provider")]
    [InlineData("23505", "pk_doctor_specialty", "app", "doctor_specialty")]
    [InlineData("23505", "pk_doctor_specialty", "people", "doctor")]
    [InlineData("23503", "pk_doctor_specialty", "people", "doctor_specialty")]
    [InlineData("23505", "uq_patient_user_id", "people", "specialty")]
    [InlineData("23505", "uq_specialty_name", "people", "patient")]
    [InlineData("23505", "uq_patient_user_id", "app", "patient")]
    [InlineData("23514", "uq_patient_user_id", "people", "patient")]
    [InlineData("23514", "ck_patient_policy_number", "people", "patient")]
    [InlineData("23505", "uq_user_email", "people", "specialty")]
    [InlineData("23505", "uq_specialty_name", "app", "specialty")]
    [InlineData("23505", "uq_specialty_name", "people", "user")]
    [InlineData("23503", "uq_specialty_name", "people", "specialty")]
    [InlineData("23514", "uq_specialty_name", "people", "specialty")]
    [InlineData("23505", null, "people", "specialty")]
    [InlineData("23505", "uq_specialty_name", null, "specialty")]
    [InlineData("23505", "uq_specialty_name", "people", null)]
    public async Task SaveChangesAsync_propaga_otros_errores_sin_traducir(
        string sqlState, string? constraint, string? schema, string? table)
    {
        var original = new DbUpdateException("Error de prueba.", CreatePostgresException(sqlState, constraint, schema, table));

        var actual = await Should.ThrowAsync<DbUpdateException>(() => SaveThrowingAsync(original));

        actual.ShouldBeSameAs(original);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_la_licencia_duplicada_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23505", "uq_doctor_license_number", "people", "doctor");
        var original = new DbUpdateException("Conflicto de licencia.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(DoctorErrors.LicenseNumberAlreadyInUse);
        conflict.Error.Code.ShouldBe("Doctor.LicenseNumberAlreadyInUse");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_correo_de_usuario_duplicado_y_conserva_la_causa()
    {
        var postgres = CreatePostgresException("23505", "uq_user_email", "app", "user");
        var original = new DbUpdateException("Conflicto de correo.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(UserErrors.EmailAlreadyInUse);
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_el_perfil_medico_duplicado_por_usuario()
    {
        var postgres = CreatePostgresException("23505", "uq_doctor_user_id", "people", "doctor");
        var original = new DbUpdateException("Conflicto de perfil.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(DoctorErrors.ProfileAlreadyExists);
        conflict.Error.Code.ShouldBe("Doctor.ProfileAlreadyExists");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    [Fact]
    public async Task SaveChangesAsync_no_traduce_un_mensaje_que_menciona_el_indice()
    {
        var original = new DbUpdateException("uq_specialty_name 23505 people specialty; uq_doctor_license_number 23505 people doctor",
            new InvalidOperationException());

        var actual = await Should.ThrowAsync<DbUpdateException>(() => SaveThrowingAsync(original));

        actual.ShouldBeSameAs(original);
    }

    [Fact]
    public async Task SaveChangesAsync_propaga_la_cancelacion()
    {
        var original = new OperationCanceledException();

        await Should.ThrowAsync<OperationCanceledException>(() => SaveThrowingAsync(original));
    }

    [Fact]
    public async Task SaveChangesAsync_traduce_la_clave_compuesta_del_vinculo_sin_perder_la_causa()
    {
        var postgres = CreatePostgresException("23505", "pk_doctor_specialty", "people", "doctor_specialty");
        var original = new DbUpdateException("Conflicto de vínculo.", postgres);

        var conflict = await Should.ThrowAsync<PersistenceConflictException>(() => SaveThrowingAsync(original));

        conflict.Error.ShouldBe(DoctorErrors.SpecialtyAlreadyAssociated);
        conflict.Error.Code.ShouldBe("Doctor.SpecialtyAlreadyAssociated");
        conflict.Error.Type.ShouldBe(ErrorType.Conflict);
        conflict.InnerException.ShouldBeSameAs(original);
        conflict.InnerException!.InnerException.ShouldBeSameAs(postgres);
    }

    private static PostgresException CreatePostgresException(string sqlState, string? constraint, string? schema, string? table) =>
        new("Error de prueba.", "ERROR", "ERROR", sqlState,
            schemaName: schema, tableName: table, constraintName: constraint);

    private static async Task SaveThrowingAsync(Exception exception)
    {
        using var provider = new ServiceCollection().BuildServiceProvider();
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql()
            .AddInterceptors(new FailingSaveInterceptor(exception))
            .Options);
        var unitOfWork = new UnitOfWork(context, new DomainEventsQueue(),
            new DomainEventDispatcher(provider, Serilog.Core.Logger.None));

        await unitOfWork.SaveChangesAsync(CancellationToken.None);
    }

    private sealed class FailingSaveInterceptor(Exception exception) : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default) =>
            throw exception;
    }
}
