namespace SGCM.Data.Application.Scheduling.Queries.GetAffectedAppointments;

/// <summary>Una cita activa que se cancelaría.</summary>
/// <param name="AppointmentId">Identificador de la cita.</param>
/// <param name="PatientName">Nombre completo del paciente.</param>
/// <param name="StartsAt">Inicio de la cita, en UTC.</param>
/// <param name="EndsAt">Fin de la cita, en UTC.</param>
public sealed record AffectedAppointmentDto(int AppointmentId, string PatientName, DateTimeOffset StartsAt, DateTimeOffset EndsAt);
