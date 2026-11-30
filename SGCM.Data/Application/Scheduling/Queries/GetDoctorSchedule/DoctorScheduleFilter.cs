using SGCM.Data.Domain.Scheduling.Appointments;

namespace SGCM.Data.Application.Scheduling.Queries.GetDoctorSchedule;

/// <summary>Filtros combinables de la agenda; un filtro nulo no se aplica.</summary>
/// <param name="Statuses">
/// Estados que se incluyen: pendiente, confirmada o completada. Vacío es la agenda: pendientes y confirmadas.
/// </param>
/// <param name="From">Primer día local, incluido.</param>
/// <param name="To">Último día local, incluido.</param>
/// <param name="PatientName">Parte del nombre del paciente, sin distinguir mayúsculas ni tildes.</param>
/// <param name="Sort">Orden por fecha de inicio.</param>
public sealed record DoctorScheduleFilter(
    IReadOnlyList<AppointmentStatus> Statuses,
    DateOnly? From,
    DateOnly? To,
    string? PatientName,
    DoctorScheduleSort Sort);
