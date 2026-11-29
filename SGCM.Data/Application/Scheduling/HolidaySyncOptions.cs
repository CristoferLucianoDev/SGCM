using Microsoft.Extensions.Options;
using SGCM.Data.Application.Common;

namespace SGCM.Data.Application.Scheduling;

/// <summary>
/// Configuración de la sincronización de feriados con el proveedor externo.
/// </summary>
public sealed class HolidaySyncOptions
{
    public const string SectionName = "HolidaySync";

    /// <summary>Días que se revisan más allá del horizonte de agenda, para que un día esté revisado antes de generar sus bloques.</summary>
    public int ExtraDaysBeyondHorizon { get; set; }

    /// <summary>Máximo de días que consulta cada ejecución.</summary>
    public int MaxDatesPerRun { get; set; }

    /// <summary>Espera entre dos consultas al proveedor, en milisegundos. El plan gratuito permite una por segundo.</summary>
    public int RequestSpacingMilliseconds { get; set; }
}

/// <summary>
/// Valida <see cref="HolidaySyncOptions"/> al arrancar la aplicación.
/// </summary>
public sealed class HolidaySyncOptionsValidator : IValidateOptions<HolidaySyncOptions>
{
    /// <inheritdoc />
    public ValidateOptionsResult Validate(string? name, HolidaySyncOptions options)
    {
        var errors = new List<string>();

        OptionsRules.Positive(errors, "HolidaySync:ExtraDaysBeyondHorizon", options.ExtraDaysBeyondHorizon);
        OptionsRules.Positive(errors, "HolidaySync:MaxDatesPerRun", options.MaxDatesPerRun);
        OptionsRules.NonNegative(errors, "HolidaySync:RequestSpacingMilliseconds", options.RequestSpacingMilliseconds);

        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }
}
