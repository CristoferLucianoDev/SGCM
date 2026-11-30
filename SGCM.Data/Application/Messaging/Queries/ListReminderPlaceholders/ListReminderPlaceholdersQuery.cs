using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.Messaging.Queries.ListReminderPlaceholders;

/// <summary>Marcadores que admiten el asunto y el cuerpo de una plantilla de recordatorio.</summary>
public sealed record ListReminderPlaceholdersQuery : IQuery<IReadOnlyList<ReminderPlaceholderDto>>;
