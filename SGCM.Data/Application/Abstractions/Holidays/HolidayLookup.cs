namespace SGCM.Data.Application.Abstractions.Holidays;

/// <summary>
/// Resultado de consultar los feriados de un día al proveedor externo.
/// </summary>
public sealed record HolidayLookup
{
    private HolidayLookup(bool succeeded, IReadOnlyList<string> holidayNames)
    {
        Succeeded = succeeded;
        HolidayNames = holidayNames;
    }

    /// <summary>
    /// Si el proveedor respondió. Es <c>false</c> si no está configurado o falló; en ese caso el día
    /// queda sin revisar y <see cref="HolidayNames"/> está vacío.
    /// </summary>
    public bool Succeeded { get; }

    /// <summary>Nombres de los feriados del día que bloquean la agenda. Vacío si es un día laborable.</summary>
    public IReadOnlyList<string> HolidayNames { get; }

    /// <summary>La consulta tuvo éxito.</summary>
    /// <param name="holidayNames">Feriados del día que bloquean la agenda; vacío si el día es laborable.</param>
    public static HolidayLookup Success(IReadOnlyList<string> holidayNames) => new(true, holidayNames);

    /// <summary>La consulta no se pudo completar.</summary>
    public static HolidayLookup Failed() => new(false, []);
}
