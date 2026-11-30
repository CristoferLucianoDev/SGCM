namespace SGCM.Web.Contracts.Messaging;

/// <summary>Marcador que el médico puede escribir en el asunto o el cuerpo de una plantilla.</summary>
/// <param name="Placeholder">El marcador tal como se escribe, por ejemplo <c>{PatientName}</c>.</param>
/// <param name="Description">Qué se escribe en su lugar al enviar el recordatorio.</param>
public sealed record ReminderPlaceholderResponse(string Placeholder, string Description);
