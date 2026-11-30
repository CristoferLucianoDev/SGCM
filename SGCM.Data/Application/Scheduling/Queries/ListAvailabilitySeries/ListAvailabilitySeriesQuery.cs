using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;

/// <summary>
/// Series de disponibilidad del médico autenticado, activas e inactivas, ordenadas por fecha de inicio y luego por id.
/// El médico sale siempre de la sesión.
/// </summary>
public sealed record ListAvailabilitySeriesQuery : IQuery<IReadOnlyList<AvailabilitySeriesDto>>;
