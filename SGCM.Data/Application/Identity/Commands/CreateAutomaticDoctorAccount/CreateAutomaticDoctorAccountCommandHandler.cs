using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Domain.Identity.Users;

namespace SGCM.Data.Application.Identity.Commands.CreateAutomaticDoctorAccount;

/// <summary>
/// Crea la cuenta del siguiente médico automático. El repositorio reserva el número dentro de la
/// transacción del comando, así que dos altas simultáneas reciben números distintos. Guarda antes
/// de terminar para devolver el id; el decorador de transacción hace el commit.
/// </summary>
internal sealed class CreateAutomaticDoctorAccountCommandHandler(
    IUserRepository userRepository,
    IPasswordHasher passwordHasher,
    IUnitOfWork unitOfWork) : ICommandHandler<CreateAutomaticDoctorAccountCommand, CreateDoctorAccountResult>
{
    public async Task<Result<CreateDoctorAccountResult>> HandleAsync(
        CreateAutomaticDoctorAccountCommand command,
        CancellationToken cancellationToken)
    {
        var number = await userRepository.ReserveNextAutomaticDoctorNumberAsync(cancellationToken);
        if (number > AutomaticDoctorAccount.MaxNumber)
        {
            return UserErrors.AutomaticDoctorNumbersExhausted;
        }

        var emailResult = Email.Create(AutomaticDoctorAccount.EmailFor(number));
        if (emailResult.IsFailure)
        {
            throw new InvalidOperationException("El correo automático generado no es válido.");
        }

        var temporaryPassword = AutomaticDoctorAccount.PasswordFor(number);

        // La regla siempre cumple la política; si no, es un error de programación.
        var password = Password.Create(temporaryPassword);
        if (password.IsFailure)
        {
            throw new InvalidOperationException("La contraseña temporal automática no cumple la política de contraseñas.");
        }

        var user = User.CreateDoctor(emailResult.Value, passwordHasher.Hash(password.Value));
        userRepository.Add(user);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return new CreateDoctorAccountResult(user.Id, user.Email.Value, temporaryPassword);
    }
}
