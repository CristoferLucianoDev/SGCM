using SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;

namespace SGCM.Data.Application.Abstractions.Persistence;

/// <summary>Lectura de las series de disponibilidad de un médico.</summary>
public interface IAvailabilitySeriesListReader
{
    /// <summary>
    /// Todas las series del médico, activas e inactivas, sin rastrear, ordenadas por fecha de inicio y luego por id.
    /// </summary>
    /// <param name="doctorId">Id del médico dueño de las series.</param>
    /// <param name="cancellationToken">Token de cancelación.</param>
    Task<IReadOnlyList<AvailabilitySeriesDto>> ListByDoctorAsync(int doctorId, CancellationToken cancellationToken);
}
