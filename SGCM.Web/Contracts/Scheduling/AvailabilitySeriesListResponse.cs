namespace SGCM.Web.Contracts.Scheduling;

/// <summary>Series del médico, activas e inactivas, ordenadas por fecha de inicio y luego por id.</summary>
public sealed record AvailabilitySeriesListResponse(IReadOnlyList<AvailabilitySeriesResponse> Items);
