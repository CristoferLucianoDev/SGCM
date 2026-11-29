using Microsoft.Extensions.Options;
using SGCM.Data.Application.Common;

namespace SGCM.Data.Infrastructure.Holidays;

/// <summary>
/// Configuración del proveedor de feriados (Public Holidays de Abstract API).
/// </summary>
public sealed class HolidayApiOptions
{
    public const string SectionName = "HolidayApi";

    /// <summary>Key del proveedor. Vacía, la consulta de feriados está desactivada.</summary>
    public string? ApiKey { get; set; }

    /// <summary>URL base del servicio.</summary>
    public string BaseUrl { get; set; } = string.Empty;

    /// <summary>Código ISO de país (dos letras) de los feriados que se consultan.</summary>
    public string CountryCode { get; set; } = string.Empty;

    /// <summary>Tipos de feriado que bloquean la agenda, por ejemplo National. No distingue mayúsculas.</summary>
    public List<string> BlockingTypes { get; set; } = [];

    /// <summary>Segundos máximos de espera por la respuesta del proveedor.</summary>
    public int TimeoutSeconds { get; set; }
}

/// <summary>
/// Valida <see cref="HolidayApiOptions"/> al arrancar la aplicación.
/// </summary>
public sealed class HolidayApiOptionsValidator : IValidateOptions<HolidayApiOptions>
{
    private const int CountryCodeLength = 2;

    /// <inheritdoc />
    public ValidateOptionsResult Validate(string? name, HolidayApiOptions options)
    {
        var errors = new List<string>();

        OptionsRules.Required(errors, "HolidayApi:BaseUrl", options.BaseUrl);
        OptionsRules.AbsoluteHttpsUrl(errors, "HolidayApi:BaseUrl", options.BaseUrl);
        OptionsRules.Required(errors, "HolidayApi:CountryCode", options.CountryCode);
        ValidateCountryCode(errors, options.CountryCode);
        ValidateBlockingTypes(errors, options.BlockingTypes);
        OptionsRules.Positive(errors, "HolidayApi:TimeoutSeconds", options.TimeoutSeconds);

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
                $"{OptionsRules.Describe("HolidayApi:CountryCode")} debe tener exactamente {CountryCodeLength} letras (valor actual: {value}).");
        }
    }

    private static void ValidateBlockingTypes(ICollection<string> errors, List<string>? types)
    {
        if (types is null || !types.Any(type => !string.IsNullOrWhiteSpace(type)))
        {
            errors.Add($"{OptionsRules.Describe("HolidayApi:BlockingTypes")} debe tener al menos un tipo de feriado.");
        }
    }
}
