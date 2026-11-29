using Microsoft.EntityFrameworkCore;
using SGCM.Data.Domain.Scheduling.Calendar;

namespace SGCM.Data.Infrastructure.Persistence.Repositories.Scheduling;

internal sealed class CalendarDayRepository(AppDbContext context) : ICalendarDayRepository
{
    public void Add(CalendarDay day) => context.CalendarDays.Add(day);

    public async Task<IReadOnlySet<DateOnly>> ListCheckedDatesAsync(
        DateOnly from, DateOnly to, CancellationToken cancellationToken) =>
        (await context.CalendarDays.AsNoTracking()
            .Where(day => day.Date >= from && day.Date <= to)
            .Select(day => day.Date)
            .ToListAsync(cancellationToken))
        .ToHashSet();

    public async Task<IReadOnlySet<DateOnly>> ListHolidaysAsync(
        DateOnly from, DateOnly to, CancellationToken cancellationToken) =>
        (await context.CalendarDays.AsNoTracking()
            .Where(day => day.IsHoliday && day.Date >= from && day.Date <= to)
            .Select(day => day.Date)
            .ToListAsync(cancellationToken))
        .ToHashSet();
}
