namespace SGCM.Web.Contracts.Scheduling;

/// <summary>
/// Detalle de una cita del médico, en cualquier estado, con el motivo de consulta, el contacto del paciente y lo que
/// el médico puede hacer con ella.
/// </summary>
/// <param name="Status">Estado en minúsculas: <c>pending</c>, <c>confirmed</c>, <c>completed</c>, <c>cancelled</c> o <c>rejected</c>.</param>
/// <param name="AllowedActions">
/// Acciones disponibles para el médico, en camelCase: cancel, reschedule, confirm, reject, extend, complete,
/// recordMedicalHistory o scheduleReminder.
/// </param>
/// <param name="ConfirmationDeadline">Límite para confirmar o rechazar; <c>null</c> si la cita no está pendiente.</param>
/// <param name="MinutesUntilConfirmationDeadline">
/// Minutos completos que faltan para ese límite, sin bajar de cero; <c>null</c> si la cita no está pendiente.
/// </param>
/// <param name="RequiresExtendedReason">
/// <c>true</c> si cancelar exige un motivo con un mínimo de palabras, por ser una cancelación con poco aviso.
/// </param>
public sealed record DoctorAppointmentDetailResponse(
    int AppointmentId,
    int PatientId,
    string PatientName,
    string PatientPhoneNumber,
    string PatientEmail,
    int SpecialtyId,
    string SpecialtyName,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateOnly AppointmentDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    string Status,
    bool IsInProgress,
    string? ReasonForVisit,
    IReadOnlyList<string> AllowedActions,
    DateTimeOffset? ConfirmationDeadline,
    int? MinutesUntilConfirmationDeadline,
    bool RequiresExtendedReason);
