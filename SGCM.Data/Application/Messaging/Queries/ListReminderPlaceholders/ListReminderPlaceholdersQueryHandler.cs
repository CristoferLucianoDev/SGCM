using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Domain.Common;

namespace SGCM.Data.Application.Messaging.Queries.ListReminderPlaceholders;

/// <summary>
/// Lista los marcadores de plantilla tomados del dominio, para que la web no los repita. No depende del médico:
/// el acceso por rol lo exige el controlador.
/// </summary>
internal sealed class ListReminderPlaceholdersQueryHandler
    : IQueryHandler<ListReminderPlaceholdersQuery, IReadOnlyList<ReminderPlaceholderDto>>
{
    /// <summary>Devuelve los marcadores en el orden en que los declara el dominio.</summary>
    public Task<Result<IReadOnlyList<ReminderPlaceholderDto>>> HandleAsync(
        ListReminderPlaceholdersQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<ReminderPlaceholderDto> items = TemplatePlaceholders.ReminderPlaceholders
            .Select(placeholder => new ReminderPlaceholderDto(placeholder.Token, placeholder.Description))
            .ToArray();

        return Task.FromResult(Result<IReadOnlyList<ReminderPlaceholderDto>>.Success(items));
    }
}
