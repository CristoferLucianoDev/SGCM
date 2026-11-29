namespace SGCM.Web.Contracts.Identity;

/// <summary>
/// Datos para cerrar una sesión.
/// </summary>
/// <param name="RefreshToken">
/// Refresh token vigente de la sesión. Puede faltar en el modo de sesión por cookie, donde se
/// toma de la cookie.
/// </param>
public sealed record LogoutRequest(string? RefreshToken)
{
    /// <summary>
    /// Oculta el token, para que no se filtre si la petición termina en un log.
    /// </summary>
    public override string ToString() => $"{nameof(LogoutRequest)} {{ RefreshToken = ******** }}";
}
