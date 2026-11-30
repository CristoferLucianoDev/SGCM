namespace SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;

/// <summary>Horario semanal recurrente del médico, vigente o no.</summary>
/// <param name="Id">Identificador de la serie.</param>
/// <param name="DaysOfWeek">Días en que se repite, en ISO 8601 (1 = lunes ... 7 = domingo), en orden y sin repetir.</param>
/// <param name="StartTime">Hora local de inicio.</param>
/// <param name="EndTime">Hora local de fin.</param>
/// <param name="StartDate">Primer día de la serie.</param>
/// <param name="EndDate">Último día de la serie, incluido; <c>null</c> si no tiene fin.</param>
/// <param name="IsActive"><c>false</c> si la serie ya no se usa para generar bloques.</param>
public sealed record AvailabilitySeriesDto(
    int Id,
    IReadOnlyList<int> DaysOfWeek,
    TimeOnly StartTime,
    TimeOnly EndTime,
    DateOnly StartDate,
    DateOnly? EndDate,
    bool IsActive);
