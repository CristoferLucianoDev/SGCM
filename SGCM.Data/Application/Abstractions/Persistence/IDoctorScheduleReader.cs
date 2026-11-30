using SGCM.Data.Application.Common;
using SGCM.Data.Application.Scheduling.Queries.GetDoctorAppointmentDetail;
using SGCM.Data.Application.Scheduling.Queries.GetDoctorSchedule;

namespace SGCM.Data.Application.Abstractions.Persistence;

/// <summary>Lee las citas del médico: la agenda (pendientes y confirmadas) o, si se pide, también las completadas.</summary>
public interface IDoctorScheduleReader
{
    /// <summary>
    /// Una página de citas con los filtros combinados y el orden pedido. Sin estados en el filtro, la agenda: pendientes y
    /// confirmadas.
    /// </summary>
    Task<PagedResult<DoctorScheduleItemDto>> ListAsync(
        int doctorId, DoctorScheduleFilter filter, int pageNumber, int pageSize, CancellationToken cancellationToken);

    /// <summary>Todas las citas entre dos fechas locales, ambas incluidas, en orden cronológico.</summary>
    Task<IReadOnlyList<DoctorScheduleItemDto>> ListRangeAsync(
        int doctorId, DateOnly from, DateOnly to, CancellationToken cancellationToken);

    /// <summary>
    /// Detalle de una cita del médico, en cualquier estado, con el contacto del paciente; <c>null</c> si no existe o es
    /// de otro médico.
    /// </summary>
    Task<DoctorAppointmentDetailData?> GetDetailAsync(int doctorId, int appointmentId, CancellationToken cancellationToken);
}
