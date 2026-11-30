namespace SGCM.Data.Application.Messaging.Queries.ListReminderPlaceholders;

/// <summary>Marcador que el médico puede escribir en una plantilla.</summary>
/// <param name="Placeholder">El marcador tal como se escribe, por ejemplo <c>{PatientName}</c>.</param>
/// <param name="Description">Qué se escribe en su lugar al enviar el recordatorio.</param>
public sealed record ReminderPlaceholderDto(string Placeholder, string Description);
