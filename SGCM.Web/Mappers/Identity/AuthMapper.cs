using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.Identity.Commands.Login;
using SGCM.Data.Application.Identity.Commands.ChangePassword;
using SGCM.Data.Application.Identity.Commands.ChangeTemporaryPassword;
using SGCM.Data.Application.Identity.Commands.Logout;
using SGCM.Data.Application.Identity.Commands.RefreshSession;
using SGCM.Web.Contracts.Identity;

namespace SGCM.Web.Mappers.Identity;

/// <summary>
/// Conversiones entre los contratos de autenticación y los comandos de Identity.
/// </summary>
public static class AuthMapper
{
    public static ChangeTemporaryPasswordCommand ToCommand(this ChangeTemporaryPasswordRequest request) =>
        new(request.NewPassword);

    public static ChangePasswordCommand ToCommand(this ChangePasswordRequest request) =>
        new(request.CurrentPassword, request.NewPassword);

    /// <summary>
    /// Arma el comando de inicio de sesión con las credenciales del cuerpo y los datos de la petición.
    /// </summary>
    /// <param name="request">Credenciales recibidas.</param>
    /// <param name="deviceName">Nombre del dispositivo, tomado de la petición.</param>
    /// <param name="ipAddress">IP del cliente, tomada de la conexión.</param>
    /// <returns>El comando de inicio de sesión.</returns>
    public static LoginCommand ToCommand(this LoginRequest request, string? deviceName, string? ipAddress) =>
        new(request.Email, request.Password, deviceName, ipAddress);

    /// <summary>
    /// Convierte el resultado del inicio de sesión en la respuesta de la API.
    /// </summary>
    /// <param name="result">Resultado del comando.</param>
    /// <returns>La respuesta, sin tokens si falta el segundo factor.</returns>
    public static LoginResponse ToResponse(this LoginResult result) => result.ToResponse(isMobile: false);

    /// <summary>Adapta el aviso al cliente declarado y, en modo cookie, deja el refresh token fuera del cuerpo.</summary>
    /// <param name="result">Resultado del comando.</param>
    /// <param name="isMobile">Si el cliente declaró ser móvil.</param>
    /// <param name="cookieMode">Si el refresh token viaja en la cookie y no en el cuerpo.</param>
    /// <returns>La respuesta, sin tokens si falta el segundo factor.</returns>
    public static LoginResponse ToResponse(this LoginResult result, bool isMobile, bool cookieMode = false)
    {
        var tokens = result.Tokens;

        return new LoginResponse(
            result.RequiresTwoFactor,
            tokens?.AccessToken.Value,
            tokens?.AccessToken.ExpiresAt,
            cookieMode ? null : tokens?.RefreshToken,
            tokens?.RefreshTokenExpiresAt,
            tokens?.PendingStep is { } step ? PendingStepClaimValues.From(step) : null,
            RequiresWebFirstAccess: isMobile && !result.RequiresTwoFactor && tokens is not null
                && result.HasPendingDoctorFirstAccess);
    }

    /// <summary>
    /// Convierte los tokens de una sesión recién abierta, por ejemplo al completar el perfil,
    /// en la misma respuesta del inicio de sesión, para que el cliente los trate igual.
    /// </summary>
    /// <param name="tokens">Tokens de la sesión.</param>
    /// <param name="cookieMode">Si el refresh token viaja en la cookie y no en el cuerpo.</param>
    /// <returns>La respuesta con los tokens; nunca pide segundo factor.</returns>
    public static LoginResponse ToResponse(this SessionTokens tokens, bool cookieMode = false) =>
        LoginResult.Authenticated(tokens).ToResponse(isMobile: false, cookieMode);

    /// <summary>
    /// Arma el comando de renovación de sesión.
    /// </summary>
    /// <param name="request">Datos recibidos, o <c>null</c> si la petición no trajo cuerpo.</param>
    /// <param name="cookieToken">Refresh token de la cookie, que se usa si el cuerpo no trae uno.</param>
    /// <returns>El comando de renovación; sin token por ninguna vía, el validador lo rechaza.</returns>
    public static RefreshSessionCommand ToCommand(this RefreshSessionRequest? request, string? cookieToken = null) =>
        new(PickToken(request?.RefreshToken, cookieToken));

    /// <summary>
    /// Arma el comando de cierre de sesión.
    /// </summary>
    /// <param name="request">Datos recibidos, o <c>null</c> si la petición no trajo cuerpo.</param>
    /// <param name="cookieToken">Refresh token de la cookie, que se usa si el cuerpo no trae uno.</param>
    /// <returns>El comando de cierre; sin token por ninguna vía, el validador lo rechaza.</returns>
    public static LogoutCommand ToCommand(this LogoutRequest? request, string? cookieToken = null) =>
        new(PickToken(request?.RefreshToken, cookieToken));

    // Un token vacío o en blanco en el cuerpo cuenta como ausente, para que la cookie siga valiendo.
    private static string PickToken(string? bodyToken, string? cookieToken) =>
        !string.IsNullOrWhiteSpace(bodyToken) ? bodyToken : cookieToken ?? bodyToken ?? string.Empty;

    /// <summary>
    /// Convierte los tokens de una sesión renovada en la respuesta de la API.
    /// </summary>
    /// <param name="tokens">Tokens de la sesión.</param>
    /// <param name="cookieMode">Si el refresh token viaja en la cookie y no en el cuerpo.</param>
    /// <returns>La respuesta con los tokens nuevos.</returns>
    public static RefreshSessionResponse ToRefreshSessionResponse(this SessionTokens tokens, bool cookieMode = false) => new(
        tokens.AccessToken.Value,
        tokens.AccessToken.ExpiresAt,
        cookieMode ? null : tokens.RefreshToken,
        tokens.RefreshTokenExpiresAt,
        tokens.PendingStep is { } step ? PendingStepClaimValues.From(step) : null);
}
