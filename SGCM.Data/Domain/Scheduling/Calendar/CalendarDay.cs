using SGCM.Data.Domain.Common;

namespace SGCM.Data.Domain.Scheduling.Calendar;

/// <summary>
/// Un día del calendario que ya se revisó contra el proveedor de feriados. Una fila por día revisado: si es
/// feriado, nadie tiene disponibilidad ese día; si es laborable, quedó confirmado. Un día sin fila todavía no se
/// revisó y se trata como laborable.
/// </summary>
public sealed class CalendarDay : AggregateRoot
{
    /// <summary>Longitud máxima del nombre de un feriado, la de la columna <c>holiday_name</c>.</summary>
    public const int HolidayNameMaxLength = 150;

    private CalendarDay()
    {
    }

    /// <summary>Fecha local del día revisado.</summary>
    public DateOnly Date { get; private set; }

    /// <summary>Si el día es feriado.</summary>
    public bool IsHoliday { get; private set; }

    /// <summary>Nombre del feriado, o <c>null</c> si el día es laborable.</summary>
    public string? HolidayName { get; private set; }

    /// <summary>Momento en que se consultó el proveedor, en UTC.</summary>
    public DateTimeOffset CheckedAt { get; private set; }

    /// <summary>Registra un día laborable confirmado.</summary>
    /// <param name="date">Fecha local del día.</param>
    /// <param name="checkedAt">Momento de la consulta al proveedor.</param>
    public static CalendarDay WorkingDay(DateOnly date, DateTimeOffset checkedAt) =>
        new() { Date = date, IsHoliday = false, HolidayName = null, CheckedAt = checkedAt.ToUniversalTime() };

    /// <summary>Registra un feriado.</summary>
    /// <param name="date">Fecha local del feriado.</param>
    /// <param name="name">Nombre del feriado; se guarda sin espacios sobrantes.</param>
    /// <param name="checkedAt">Momento de la consulta al proveedor.</param>
    /// <returns>
    /// El día, o <see cref="CalendarDayErrors.HolidayNameRequired"/> o
    /// <see cref="CalendarDayErrors.HolidayNameTooLong"/> si el nombre no es válido.
    /// </returns>
    public static Result<CalendarDay> Holiday(DateOnly date, string? name, DateTimeOffset checkedAt)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return CalendarDayErrors.HolidayNameRequired;
        if (trimmed.Length > HolidayNameMaxLength) return CalendarDayErrors.HolidayNameTooLong;

        return new CalendarDay { Date = date, IsHoliday = true, HolidayName = trimmed, CheckedAt = checkedAt.ToUniversalTime() };
    }
}
