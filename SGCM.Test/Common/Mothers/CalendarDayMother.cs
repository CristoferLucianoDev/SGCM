using NSubstitute;
using SGCM.Data.Domain.Scheduling.Calendar;

namespace SGCM.Test.Common.Mothers;

/// <summary>
/// Object Mother de <see cref="ICalendarDayRepository"/> y de <see cref="CalendarDay"/>: un repositorio de
/// pruebas que responde con las fechas indicadas, filtradas por el rango que se le pide.
/// </summary>
public static class CalendarDayMother
{
    /// <summary>Hora de consulta que llevan los días de las pruebas.</summary>
    public static readonly DateTimeOffset CheckedAt = new(2027, 1, 4, 10, 0, 0, TimeSpan.Zero);

    /// <summary>
    /// Repositorio de pruebas. Sin argumentos no tiene feriados ni días revisados.
    /// </summary>
    /// <param name="holidays">Fechas registradas como feriado.</param>
    /// <param name="checkedDates">Fechas que ya tienen una fila, sean feriado o laborables.</param>
    public static ICalendarDayRepository Repository(
        IReadOnlyCollection<DateOnly>? holidays = null, IReadOnlyCollection<DateOnly>? checkedDates = null)
    {
        var repository = Substitute.For<ICalendarDayRepository>();
        repository.ListHolidaysAsync(Arg.Any<DateOnly>(), Arg.Any<DateOnly>(), Arg.Any<CancellationToken>())
            .Returns(call => InRange(holidays, call.ArgAt<DateOnly>(0), call.ArgAt<DateOnly>(1)));
        repository.ListCheckedDatesAsync(Arg.Any<DateOnly>(), Arg.Any<DateOnly>(), Arg.Any<CancellationToken>())
            .Returns(call => InRange(checkedDates, call.ArgAt<DateOnly>(0), call.ArgAt<DateOnly>(1)));

        return repository;
    }

    /// <summary>Un feriado válido.</summary>
    public static CalendarDay Holiday(DateOnly date, string name = "Año Nuevo") =>
        CalendarDay.Holiday(date, name, CheckedAt).Value;

    private static Task<IReadOnlySet<DateOnly>> InRange(IReadOnlyCollection<DateOnly>? dates, DateOnly from, DateOnly to) =>
        Task.FromResult<IReadOnlySet<DateOnly>>(
            (dates ?? []).Where(date => date >= from && date <= to).ToHashSet());
}
