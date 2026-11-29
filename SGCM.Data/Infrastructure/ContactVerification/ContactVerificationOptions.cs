using Microsoft.Extensions.Options;
using SGCM.Data.Application.Common;

namespace SGCM.Data.Infrastructure.ContactVerification;

/// <summary>
/// Configuración de la verificación externa de correos y teléfonos con Abstract API.
/// Las keys son opcionales: vacías desactivan la verificación correspondiente.
/// </summary>
public sealed class ContactVerificationOptions
{
    public const string SectionName = "ContactVerification";

    /// <summary>Key de Email Intelligence. Vacía, los correos no se verifican.</summary>
    public string? EmailApiKey { get; set; }

    /// <summary>Key de Phone Intelligence. Vacía, los teléfonos no se verifican.</summary>
    public string? PhoneApiKey { get; set; }

    /// <summary>URL base del servicio de verificación de correos.</summary>
    public string EmailBaseUrl { get; set; } = string.Empty;

    /// <summary>URL base del servicio de verificación de teléfonos.</summary>
    public string PhoneBaseUrl { get; set; } = string.Empty;

    /// <summary>Código ISO de país (dos letras) con el que se interpretan los teléfonos sin prefijo internacional.</summary>
    public string PhoneCountry { get; set; } = string.Empty;

    /// <summary>Segundos máximos de espera por la respuesta del proveedor.</summary>
    public int TimeoutSeconds { get; set; }
}

/// <summary>
/// Valida <see cref="ContactVerificationOptions"/> al arrancar la aplicación.
/// </summary>
public sealed class ContactVerificationOptionsValidator : IValidateOptions<ContactVerificationOptions>
{
    private const int CountryCodeLength = 2;

    /// <inheritdoc />
    public ValidateOptionsResult Validate(string? name, ContactVerificationOptions options)
    {
        var errors = new List<string>();

        OptionsRules.Required(errors, "ContactVerification:EmailBaseUrl", options.EmailBaseUrl);
        OptionsRules.AbsoluteHttpsUrl(errors, "ContactVerification:EmailBaseUrl", options.EmailBaseUrl);
        OptionsRules.Required(errors, "ContactVerification:PhoneBaseUrl", options.PhoneBaseUrl);
        OptionsRules.AbsoluteHttpsUrl(errors, "ContactVerification:PhoneBaseUrl", options.PhoneBaseUrl);
        OptionsRules.Required(errors, "ContactVerification:PhoneCountry", options.PhoneCountry);
        ValidateCountryCode(errors, options.PhoneCountry);
        OptionsRules.Positive(errors, "ContactVerification:TimeoutSeconds", options.TimeoutSeconds);

        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }

    private static void ValidateCountryCode(ICollection<string> errors, string? value)
    {
        // El valor vacío ya lo reporta Required.
        if (string.IsNullOrWhiteSpace(value))
        {
            return;
        }

        if (value.Length != CountryCodeLength || !value.All(char.IsAsciiLetter))
        {
            errors.Add(
                $"{OptionsRules.Describe("ContactVerification:PhoneCountry")} debe tener exactamente {CountryCodeLength} letras (valor actual: {value}).");
        }
    }
}
