using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;

namespace SGCM.Data.Application.Identity.Commands.CreateAutomaticDoctorAccount;

/// <summary>
/// Pide crear la cuenta del siguiente médico automático: correo <c>medicoN@sgcm.com.do</c> y
/// contraseña temporal <c>sgcm#NNNN</c>, donde N sigue al último número existente. No lleva datos:
/// el número lo decide la base de datos.
/// </summary>
public sealed record CreateAutomaticDoctorAccountCommand : ICommand<CreateDoctorAccountResult>;
