using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.Scheduling.Commands.SyncPublicHolidays;

/// <summary>
/// Revisa contra el proveedor los días que todavía no se han revisado, hasta el horizonte más el margen.
/// Devuelve cuántos días registró. Lo ejecuta el job de feriados.
/// </summary>
public sealed record SyncPublicHolidaysCommand : ICommand<int>;
