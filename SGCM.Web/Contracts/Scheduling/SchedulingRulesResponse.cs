namespace SGCM.Web.Contracts.Scheduling;

/// <summary>Reglas de la agenda tomadas de la configuración; no llevan datos personales.</summary>
/// <param name="AppointmentDurationHours">Duración de una cita, en horas.</param>
/// <param name="MinimumBlockDurationHours">Duración mínima de un bloque de disponibilidad, en horas.</param>
/// <param name="MinimumBookingLeadDays">Anticipación mínima para agendar, en días.</param>
/// <param name="BookingHorizonDays">Hasta cuántos días hacia adelante se puede agendar.</param>
/// <param name="PatientCancellationDeadlineHours">Horas antes de la cita hasta las que el paciente puede cancelar.</param>
/// <param name="PatientRescheduleDeadlineHours">Horas antes de la cita hasta las que el paciente puede reprogramar.</param>
public sealed record SchedulingRulesResponse(
    int AppointmentDurationHours,
    int MinimumBlockDurationHours,
    int MinimumBookingLeadDays,
    int BookingHorizonDays,
    int PatientCancellationDeadlineHours,
    int PatientRescheduleDeadlineHours);
