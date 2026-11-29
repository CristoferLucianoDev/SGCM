using Microsoft.Extensions.Options;
using SGCM.Data.Application.Common;

namespace SGCM.Web.Hosting;

/// <summary>
/// Configuración del proxy inverso que hay delante de la app (sección <c>ReverseProxy</c>).
/// </summary>
public sealed class ReverseProxyOptions
{
    /// <summary>
    /// Nombre de la sección de configuración.
    /// </summary>
    public const string SectionName = "ReverseProxy";

    /// <summary>
    /// Cuántos proxies hay delante de la app. En producción lo define la variable de entorno
    /// <c>ReverseProxy__ForwardLimit</c>.
    /// </summary>
    public int ForwardLimit { get; set; }
}

/// <summary>
/// Valida <see cref="ReverseProxyOptions"/> al arrancar la app.
/// </summary>
public sealed class ReverseProxyOptionsValidator : IValidateOptions<ReverseProxyOptions>
{
    /// <summary>
    /// Comprueba que <see cref="ReverseProxyOptions.ForwardLimit"/> sea mayor que cero.
    /// </summary>
    /// <param name="name">Nombre de la instancia de opciones.</param>
    /// <param name="options">Opciones a validar.</param>
    /// <returns>Éxito, o un fallo que nombra la clave inválida.</returns>
    public ValidateOptionsResult Validate(string? name, ReverseProxyOptions options)
    {
        var errors = new List<string>();

        OptionsRules.Positive(errors, "ReverseProxy:ForwardLimit", options.ForwardLimit);

        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }
}
