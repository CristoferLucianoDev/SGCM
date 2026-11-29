namespace SGCM.Web.Contracts.Common;

/// <summary>
/// Modo de sesión declarado por el cliente. Con el valor <see cref="Cookie"/> el refresh token
/// viaja en una cookie HttpOnly en lugar del cuerpo, que es lo que necesita un cliente web para
/// que su JavaScript nunca lo vea. La ausencia conserva el comportamiento anterior; valores
/// vacíos, desconocidos o múltiples se rechazan. Es declarativo: no acredita procedencia ni
/// concede permisos.
/// </summary>
public static class SessionModeHeader
{
    public const string Name = "X-SGCM-Session";
    public const string Cookie = "cookie";
}
