namespace SGCM.Web.Contracts.Identity;

/// <summary>
/// Cuenta de médico creada y su contraseña temporal.
/// </summary>
/// <param name="UserId">Id del usuario creado.</param>
/// <param name="Email">Correo normalizado de la cuenta.</param>
/// <param name="TemporaryPassword">Contraseña temporal en claro; solo se entrega en esta respuesta.</param>
public sealed record DoctorAccountResponse(int UserId, string Email, string TemporaryPassword)
{
    /// <summary>
    /// Oculta la contraseña, para que no se filtre si la respuesta termina en un log.
    /// </summary>
    public override string ToString() =>
        $"{nameof(DoctorAccountResponse)} {{ UserId = {UserId}, Email = {Email}, TemporaryPassword = ******** }}";
}
