using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Domain.Identity.Users;

namespace SGCM.Data.Application.Identity.Commands.CreateAdministratorAccount;

/// <summary>
/// Crea la cuenta de un administrador con la contraseña recibida. Guarda antes de terminar
/// para devolver el id; el decorador de transacción hace el commit.
/// </summary>
internal sealed class CreateAdministratorAccountCommandHandler(
    IUserRepository userRepository,
    IPasswordHasher passwordHasher,
    IUnitOfWork unitOfWork) : ICommandHandler<CreateAdministratorAccountCommand, int>
{
    public async Task<Result<int>> HandleAsync(
        CreateAdministratorAccountCommand command,
        CancellationToken cancellationToken)
    {
        var emailResult = Email.Create(command.Email);
        if (emailResult.IsFailure)
        {
            return emailResult.Error;
        }

        var passwordResult = Password.Create(command.Password);
        if (passwordResult.IsFailure)
        {
            return passwordResult.Error;
        }

        // Cualquier cuenta con ese correo, pendiente, confirmada o inactiva, bloquea el alta.
        var existing = await userRepository.GetByEmailAsync(emailResult.Value, cancellationToken);
        if (existing is not null)
        {
            return UserErrors.EmailAlreadyInUse;
        }

        var user = User.CreateAdministrator(emailResult.Value, passwordHasher.Hash(passwordResult.Value));
        userRepository.Add(user);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return user.Id;
    }
}
