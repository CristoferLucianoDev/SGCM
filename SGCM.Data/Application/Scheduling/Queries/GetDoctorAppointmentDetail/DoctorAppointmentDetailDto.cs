using SGCM.Data.Domain.Scheduling.Appointments;

namespace SGCM.Data.Application.Scheduling.Queries.GetDoctorAppointmentDetail;

/// <summary>
/// Detalle de una cita del médico, en cualquier estado: el motivo de consulta y los datos de contacto del paciente,
/// con la fecha y las horas locales de la agenda, más lo que el médico puede hacer con ella en ese instante.
/// </summary>
/// <param name="AllowedActions">
/// Acciones disponibles para el médico, si cancelar exige un motivo extendido y el plazo para confirmar, calculados
/// por la cita con <see cref="Appointment.GetAllowedActions"/>.
/// </param>
public sealed record DoctorAppointmentDetailDto(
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
    AppointmentStatus Status,
    bool IsInProgress,
    string? ReasonForVisit,
    AllowedAppointmentActions AllowedActions)
{
    /// <summary>Arma el detalle con los datos leídos y las acciones que calculó la cita.</summary>
    public static DoctorAppointmentDetailDto From(DoctorAppointmentDetailData data, AllowedAppointmentActions allowed) =>
        new(data.AppointmentId, data.PatientId, data.PatientName, data.PatientPhoneNumber, data.PatientEmail,
            data.SpecialtyId, data.SpecialtyName, data.StartsAt, data.EndsAt, data.AppointmentDate, data.StartTime,
            data.EndTime, data.Status, data.IsInProgress, data.ReasonForVisit, allowed);
}
