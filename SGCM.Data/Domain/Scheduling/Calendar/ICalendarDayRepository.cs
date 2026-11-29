using SGCM.Data.Domain.Common.Interfaces;

namespace SGCM.Data.Domain.Scheduling.Calendar;

/// <summary>
/// Repositorio de los días del calendario ya revisados contra el proveedor de feriados.
/// <c>Add</c> viene de <see cref="IRepository{TAggregate}"/>.
/// </summary>
public interface ICalendarDayRepository : IRepository<CalendarDay>
{
    /// <summary>Fechas del rango que ya tienen una fila, sean feriado o laborables.</summary>
    /// <param name="from">Primera fecha del rango, incluida.</param>
    /// <param name="to">Última fecha del rango, incluida.</param>
    /// <param name="cancellationToken">Token de cancelación.</param>
    Task<IReadOnlySet<DateOnly>> ListCheckedDatesAsync(DateOnly from, DateOnly to, CancellationToken cancellationToken);

    /// <summary>Fechas del rango registradas como feriado.</summary>
    /// <param name="from">Primera fecha del rango, incluida.</param>
    /// <param name="to">Última fecha del rango, incluida.</param>
    /// <param name="cancellationToken">Token de cancelación.</param>
    Task<IReadOnlySet<DateOnly>> ListHolidaysAsync(DateOnly from, DateOnly to, CancellationToken cancellationToken);
}
