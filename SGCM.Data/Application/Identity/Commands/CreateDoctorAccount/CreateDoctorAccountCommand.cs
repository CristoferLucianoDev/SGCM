using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;

/// <summary>
/// Pide crear la cuenta de un médico con el correo indicado y una contraseña temporal aleatoria
/// (alta manual). Lo usan la herramienta de alta y el panel del administrador.
/// </summary>
/// <param name="Email">Correo real del médico.</param>
public sealed record CreateDoctorAccountCommand(string Email) : ICommand<CreateDoctorAccountResult>;