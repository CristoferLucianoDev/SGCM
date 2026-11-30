namespace SGCM.Web.Contracts.Messaging;

/// <summary>Marcadores que admite una plantilla de recordatorio, en el orden del dominio.</summary>
public sealed record ReminderPlaceholderListResponse(IReadOnlyList<ReminderPlaceholderResponse> Items);
