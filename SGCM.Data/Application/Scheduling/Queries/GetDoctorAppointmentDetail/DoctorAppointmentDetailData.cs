using SGCM.Data.Domain.Scheduling.Appointments;

namespace SGCM.Data.Application.Scheduling.Queries.GetDoctorAppointmentDetail;

/// <summary>
/// Lo que el lector lee de una cita del médico: el motivo de consulta y los datos de contacto del paciente, con la
/// fecha y las horas locales de la agenda. Las acciones permitidas no vienen de la base: las calcula la cita al
/// armar el <see cref="DoctorAppointmentDetailDto"/>.
/// </summary>
public sealed record DoctorAppointmentDetailData(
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
    string? ReasonForVisit);
