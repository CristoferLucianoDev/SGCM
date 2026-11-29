namespace SGCM.Data.Application.Abstractions.Holidays;

/// <summary>
/// Consulta a un proveedor externo los feriados de un día.
/// </summary>
public interface IPublicHolidayProvider
{
    /// <summary>
    /// Consulta los feriados de una fecha.
    /// </summary>
    /// <param name="date">Fecha local a consultar.</param>
    /// <param name="cancellationToken">Token de cancelación del llamador.</param>
    /// <returns>
    /// Los feriados que bloquean la agenda, o <see cref="HolidayLookup.Failed"/> si el proveedor no está
    /// configurado o no se pudo consultar.
    /// </returns>
    /// <exception cref="OperationCanceledException">El llamador canceló la operación.</exception>
    Task<HolidayLookup> GetHolidaysAsync(DateOnly date, CancellationToken cancellationToken);
}
