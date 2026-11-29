using FluentValidation;
using FluentValidation.Results;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Domain.Identity.Users;

namespace SGCM.Data.Application.Identity.Commands.RegisterPatientAccount;

/// <summary>
/// Rechaza el registro antes de llegar al handler si el correo o la contraseña no son válidos.
/// Las reglas viven en los value objects; el validador solo las aplica para fallar pronto.
/// Al final consulta al proveedor externo si el correo puede recibir mensajes y no es temporal.
/// </summary>
public sealed class RegisterPatientAccountCommandValidator : AbstractValidator<RegisterPatientAccountCommand>
{
    public RegisterPatientAccountCommandValidator(IEmailVerifier emailVerifier)
    {
        // El proveedor externo tiene cuota: solo se llama si las reglas de formato ya pasaron.
        ClassLevelCascadeMode = CascadeMode.Stop;

        RuleFor(command => command.Email).Custom((email, context) =>
            AddFailureIfInvalid(context, Email.Create(email)));

        RuleFor(command => command.Password).Custom((password, context) =>
            AddFailureIfInvalid(context, Password.Create(password)));

        RuleFor(command => command.Email).CustomAsync(async (email, context, cancellationToken) =>
        {
            // Se verifica el correo normalizado, el mismo que se guardará, no el texto crudo del cliente.
            var normalized = Email.Create(email);
            if (normalized.IsFailure)
            {
                return;
            }

            var verdict = await emailVerifier.VerifyAsync(normalized.Value.Value, cancellationToken);
            var error = verdict switch
            {
                EmailVerdict.Undeliverable => UserErrors.UndeliverableEmail,
                EmailVerdict.Disposable => UserErrors.DisposableEmail,
                _ => null
            };

            if (error is not null)
            {
                context.AddFailure(new ValidationFailure(context.PropertyPath, error.Description)
                {
                    ErrorCode = error.Code
                });
            }
        });
    }

    private static void AddFailureIfInvalid(ValidationContext<RegisterPatientAccountCommand> context, Result result)
    {
        if (result.IsSuccess)
        {
            return;
        }

        context.AddFailure(new ValidationFailure(context.PropertyPath, result.Error.Description)
        {
            ErrorCode = result.Error.Code
        });
    }
}