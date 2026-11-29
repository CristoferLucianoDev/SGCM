using SGCM.Data.Domain.Common;

namespace SGCM.Data.Domain.Scheduling.Calendar;

/// <summary>Errores de un día del calendario: de validación del nombre y de conflicto entre sincronizaciones.</summary>
public static class CalendarDayErrors
{
    /// <summary>Otra ejecución de la sincronización ya registró el día; se reintenta en la siguiente.</summary>
    public static readonly Error AlreadyChecked = Error.Conflict(
        "CalendarDay.AlreadyChecked", "El día ya fue revisado.");

    /// <summary>Un feriado se registra con su nombre.</summary>
    public static readonly Error HolidayNameRequired = Error.Validation(
        "CalendarDay.HolidayNameRequired", "El nombre del feriado es obligatorio.");

    /// <summary>El nombre del feriado supera lo que cabe en la columna.</summary>
    public static readonly Error HolidayNameTooLong = Error.Validation(
        "CalendarDay.HolidayNameTooLong",
        $"El nombre del feriado no puede superar los {CalendarDay.HolidayNameMaxLength} caracteres.");
}
