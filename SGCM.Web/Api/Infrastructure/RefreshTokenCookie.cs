using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Common;
using SGCM.Web.Contracts.Common;

namespace SGCM.Web.Api.Infrastructure;

/// <summary>
/// Cookie que guarda el refresh token de los clientes web que piden el modo de sesión por cookie.
/// Escritura y borrado comparten los mismos atributos de ámbito, porque el navegador solo elimina
/// una cookie si el Path, el Secure y el SameSite coinciden con los de la que guardó.
/// </summary>
public static class RefreshTokenCookie
{
    /// <summary>Nombre de la cookie.</summary>
    public const string Name = "sgcm_refresh";

    /// <summary>
    /// Solo las rutas de autenticación necesitan la cookie: acotar el Path evita que viaje en cada
    /// petición de la API.
    /// </summary>
    public const string Path = "/api/auth";

    /// <summary>Código estable del error de modo de sesión inválido.</summary>
    public const string InvalidSessionModeCode = "Request.InvalidSessionMode";

    private static readonly Error InvalidSessionMode = Error.Validation(
        InvalidSessionModeCode, "El modo de sesión debe ser cookie, con un único valor.");

    /// <summary>
    /// Lee el modo de sesión declarado en la petición.
    /// </summary>
    /// <param name="request">Petición entrante.</param>
    /// <returns>
    /// <c>true</c> si pide el modo cookie, <c>false</c> si no trae el encabezado, o un error de
    /// validación si el valor está vacío, es desconocido o viene repetido.
    /// </returns>
    public static Result<bool> ReadMode(HttpRequest request)
    {
        if (!request.Headers.TryGetValue(SessionModeHeader.Name, out var values)) return false;
        if (values.Count != 1) return InvalidSessionMode;

        var value = values[0]?.Trim();
        return string.Equals(value, SessionModeHeader.Cookie, StringComparison.OrdinalIgnoreCase)
            ? true
            : InvalidSessionMode;
    }

    /// <summary>
    /// Guarda el refresh token en la cookie. Expira junto con la sesión.
    /// </summary>
    /// <param name="response">Respuesta saliente.</param>
    /// <param name="tokens">Tokens de la sesión; solo se usa el refresh token y su vencimiento.</param>
    public static void Write(HttpResponse response, SessionTokens tokens) =>
        response.Cookies.Append(Name, tokens.RefreshToken, Options(tokens.RefreshTokenExpiresAt));

    /// <summary>
    /// Lee el refresh token de la cookie.
    /// </summary>
    /// <param name="request">Petición entrante.</param>
    /// <returns>El refresh token, o <c>null</c> si la cookie no vino.</returns>
    public static string? Read(HttpRequest request) =>
        request.Cookies.TryGetValue(Name, out var value) ? value : null;

    /// <summary>
    /// Pide al navegador que elimine la cookie.
    /// </summary>
    /// <param name="response">Respuesta saliente.</param>
    public static void Delete(HttpResponse response) => response.Cookies.Delete(Name, Options(null));

    // HttpOnly: el JavaScript de la página no puede leer el token, así un XSS no lo roba.
    // Secure: no viaja por http. SameSite=Strict: ningún sitio ajeno puede provocar su envío.
    private static CookieOptions Options(DateTimeOffset? expires) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = Path,
        Expires = expires
    };
}
