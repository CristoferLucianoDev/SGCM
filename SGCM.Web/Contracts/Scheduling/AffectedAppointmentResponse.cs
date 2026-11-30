namespace SGCM.Web.Contracts.Scheduling;

/// <summary>Una cita activa que se cancelaría al cerrar o reprogramar el bloque.</summary>
/// <param name="AppointmentId">Identificador de la cita.</param>
/// <param name="PatientName">Nombre completo del paciente.</param>
/// <param name="StartsAt">Inicio de la cita, en UTC.</param>
/// <param name="EndsAt">Fin de la cita, en UTC.</param>
public sealed record AffectedAppointmentResponse(int AppointmentId, string PatientName, DateTimeOffset StartsAt, DateTimeOffset EndsAt);
