using Microsoft.Extensions.Options;
using SGCM.Data.Application.Abstractions.Holidays;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Scheduling;
using SGCM.Data.Domain.Scheduling.Calendar;

namespace SGCM.Data.Application.Scheduling.Commands.SyncPublicHolidays;

/// <summary>
/// Registra los días sin revisar, de menor a mayor, hasta el horizonte de agenda más el margen configurado. Cada
/// ejecución se limita a <see cref="HolidaySyncOptions.MaxDatesPerRun"/> días porque corre dentro de una sola
/// transacción y las consultas van espaciadas (el plan gratuito del proveedor permite una por segundo): sin el
/// límite, la primera ejecución mantendría la transacción abierta durante todo el horizonte. Los días que
/// faltan se completan en las ejecuciones siguientes. Si el proveedor falla, se detiene sin consultar los demás
/// días para no gastar cuota mientras esté caído; el día queda sin revisar y se reintenta después. El decorador
/// guarda los días registrados.
/// </summary>
internal sealed class SyncPublicHolidaysCommandHandler(
    ICalendarDayRepository calendarDays,
    IPublicHolidayProvider holidayProvider,
    IDateTimeProvider clock,
    BusinessCalendar calendar,
    IOptions<SchedulingOptions> schedulingOptions,
    IOptions<HolidaySyncOptions> syncOptions) : ICommandHandler<SyncPublicHolidaysCommand, int>
{
    public async Task<Result<int>> HandleAsync(SyncPublicHolidaysCommand command, CancellationToken cancellationToken)
    {
        var sync = syncOptions.Value;
        var now = clock.UtcNow;
        var today = calendar.ToLocalDate(now);
        var last = today.AddDays(schedulingOptions.Value.BookingHorizonDays + sync.ExtraDaysBeyondHorizon);

        var alreadyChecked = await calendarDays.ListCheckedDatesAsync(today, last, cancellationToken);
        var pending = Enumerable.Range(0, last.DayNumber - today.DayNumber + 1)
            .Select(offset => today.AddDays(offset))
            .Where(date => !alreadyChecked.Contains(date))
            .Take(sync.MaxDatesPerRun);

        var registered = 0;
        foreach (var date in pending)
        {
            if (registered > 0 && sync.RequestSpacingMilliseconds > 0)
                await Task.Delay(sync.RequestSpacingMilliseconds, cancellationToken);

            var lookup = await holidayProvider.GetHolidaysAsync(date, cancellationToken);
            if (!lookup.Succeeded) break;

            var day = CalendarDayFor(date, lookup, now);
            if (day.IsFailure) return day.Error;

            calendarDays.Add(day.Value);
            registered++;
        }

        return registered;
    }

    private static Result<CalendarDay> CalendarDayFor(DateOnly date, HolidayLookup lookup, DateTimeOffset checkedAt)
    {
        if (lookup.HolidayNames.Count == 0) return CalendarDay.WorkingDay(date, checkedAt);

        // El nombre viene de un proveedor externo: se recorta para que un nombre largo no impida registrar el día
        // ni haga fallar toda la ejecución.
        var name = lookup.HolidayNames[0].Trim();
        if (name.Length > CalendarDay.HolidayNameMaxLength) name = name[..CalendarDay.HolidayNameMaxLength];

        return CalendarDay.Holiday(date, name, checkedAt);
    }
}
