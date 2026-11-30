using System.Text.RegularExpressions;

namespace SGCM.Data.Domain.Common;

public static partial class TemplatePlaceholders
{
    /// <summary>Marcador que admiten las plantillas de recordatorio, con su descripción para el médico.</summary>
    /// <param name="Name">Nombre de la variable, sin llaves, por ejemplo <c>PatientName</c>.</param>
    /// <param name="Description">Qué se escribe en su lugar al enviar el recordatorio.</param>
    public sealed record ReminderPlaceholder(string Name, string Description)
    {
        /// <summary>El marcador tal como se escribe en la plantilla, por ejemplo <c>{PatientName}</c>.</summary>
        public string Token => $"{{{Name}}}";
    }

    /// <summary>
    /// Marcadores que admiten el asunto y el cuerpo de una plantilla de recordatorio, los mismos que permite
    /// ck_reminder_template_variables en la base. Es la única fuente: el dominio y la API la leen de aquí.
    /// </summary>
    public static readonly IReadOnlyList<ReminderPlaceholder> ReminderPlaceholders =
    [
        new("PatientName", "Nombre completo del paciente."),
        new("DoctorName", "Nombre completo del médico."),
        new("AppointmentDate", "Fecha de la cita."),
        new("StartTime", "Hora de inicio de la cita."),
        new("SpecialtyName", "Especialidad de la cita.")
    ];

    [GeneratedRegex(@"\{([A-Za-z]+)\}")]
    public static partial Regex Pattern();

    // Cualquier cosa entre llaves, como la detecta ck_reminder_template_variables: así "{Patient Name}" también se
    // rechaza aunque no sea un nombre de variable válido.
    [GeneratedRegex(@"\{([^{}]*)\}")]
    private static partial Regex AnyBraces();

    /// <summary>
    /// Devuelve, en orden de aparición y sin repetir, lo que hay entre llaves y no está en <paramref name="allowed"/>.
    /// </summary>
    public static IReadOnlyList<string> FindUnknown(string template, IReadOnlyCollection<string> allowed) =>
        AnyBraces().Matches(template)
            .Select(match => match.Groups[1].Value)
            .Where(name => !allowed.Contains(name))
            .Distinct()
            .ToArray();

    public static IReadOnlyCollection<string> Extract(string template) =>
        Pattern().Matches(template)
            .Select(match => match.Groups[1].Value)
            .Distinct()
            .ToArray();
}