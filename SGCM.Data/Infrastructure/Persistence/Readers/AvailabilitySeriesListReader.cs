using Microsoft.EntityFrameworkCore;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;
using SGCM.Data.Domain.Scheduling.Availability;

namespace SGCM.Data.Infrastructure.Persistence.Readers;

internal sealed class AvailabilitySeriesListReader(AppDbContext context) : IAvailabilitySeriesListReader
{
    public async Task<IReadOnlyList<AvailabilitySeriesDto>> ListByDoctorAsync(
        int doctorId, CancellationToken cancellationToken)
    {
        // Los días se guardan en un campo de respaldo que EF no proyecta: se cargan las series y se mapean en memoria.
        var series = await context.DoctorAvailabilitySeries.AsNoTracking()
            .Where(item => item.DoctorId == doctorId)
            .OrderBy(item => item.StartDate)
            .ThenBy(item => item.Id)
            .ToListAsync(cancellationToken);

        return series.Select(ToDto).ToArray();
    }

    private static AvailabilitySeriesDto ToDto(DoctorAvailabilitySeries series) => new(
        series.Id,
        series.DaysOfWeek.Select(DoctorAvailabilitySeries.IsoDayNumber).ToArray(),
        series.StartTime,
        series.EndTime,
        series.StartDate,
        series.EndDate,
        series.IsActive);
}
