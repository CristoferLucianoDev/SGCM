using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.Identity.Commands.CreateAdministratorAccount;

/// <summary>
/// Pide crear la cuenta de un administrador con la contraseña que él mismo eligió. Solo lo usa
/// la herramienta de consola de alta; no se expone en la API.
/// </summary>
/// <param name="Email">Correo del administrador.</param>
/// <param name="Password">Contraseña en claro.</param>
public sealed record CreateAdministratorAccountCommand(string Email, string Password) : ICommand<int>
{
    /// <summary>
    /// Oculta la contraseña, para que no se filtre si el comando termina en un log.
    /// </summary>
    public override string ToString() =>
        $"{nameof(CreateAdministratorAccountCommand)} {{ Email = {Email}, Password = ******** }}";
}
