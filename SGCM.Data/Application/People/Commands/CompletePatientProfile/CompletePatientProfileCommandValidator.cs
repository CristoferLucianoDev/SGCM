using FluentValidation;
using FluentValidation.Results;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.People.Patients;

namespace SGCM.Data.Application.People.Commands.CompletePatientProfile;

/// <summary>
/// Rechaza el perfil antes de llegar al handler si sus datos no son válidos. Las reglas viven
/// en <see cref="Patient.Create"/>; el validador solo las aplica para fallar pronto. Al final consulta
/// al proveedor externo si los teléfonos son válidos.
/// </summary>
public sealed class CompletePatientProfileCommandValidator : AbstractValidator<CompletePatientProfileCommand>
{
    // El usuario no viaja en el comando, lo resuelve el handler; aquí solo se validan los datos.
    private const int AnyValidUserId = 1;

    private static readonly Dictionary<string, string> PropertyByErrorCode = new()
    {
        [PatientErrors.FirstNameRequired.Code] = nameof(CompletePatientProfileCommand.FirstName),
        [PatientErrors.FirstNameTooLong.Code] = nameof(CompletePatientProfileCommand.FirstName),
        [PatientErrors.LastNameRequired.Code] = nameof(CompletePatientProfileCommand.LastName),
        [PatientErrors.LastNameTooLong.Code] = nameof(CompletePatientProfileCommand.LastName),
        [PatientErrors.InvalidBirthDate.Code] = nameof(CompletePatientProfileCommand.BirthDate),
        [PatientErrors.PhoneRequired.Code] = nameof(CompletePatientProfileCommand.PhoneNumber),
        [PatientErrors.PhoneTooLong.Code] = nameof(CompletePatientProfileCommand.PhoneNumber),
        [PatientErrors.AddressTooLong.Code] = nameof(CompletePatientProfileCommand.Address),
        [PatientErrors.IncompleteEmergencyContact.Code] = nameof(CompletePatientProfileCommand.EmergencyContactName),
        [PatientErrors.EmergencyContactNameTooLong.Code] = nameof(CompletePatientProfileCommand.EmergencyContactName),
        [PatientErrors.EmergencyContactPhoneTooLong.Code] = nameof(CompletePatientProfileCommand.EmergencyContactPhone),
        [PatientErrors.InvalidInsuranceProvider.Code] = nameof(CompletePatientProfileCommand.InsuranceProviderId),
        [PatientErrors.PolicyNumberRequired.Code] = nameof(CompletePatientProfileCommand.PolicyNumber),
        [PatientErrors.PolicyNumberTooLong.Code] = nameof(CompletePatientProfileCommand.PolicyNumber)
    };

    public CompletePatientProfileCommandValidator(IDateTimeProvider dateTimeProvider, IPhoneVerifier phoneVerifier)
    {
        // El proveedor externo tiene cuota: solo se llama si las reglas de formato ya pasaron.
        ClassLevelCascadeMode = CascadeMode.Stop;

        RuleFor(command => command).Custom((command, context) =>
        {
            var result = Patient.Create(
                AnyValidUserId,
                command.FirstName,
                command.LastName,
                command.BirthDate,
                command.PhoneNumber,
                command.Address,
                command.EmergencyContactName,
                command.EmergencyContactPhone,
                command.InsuranceProviderId,
                command.PolicyNumber,
                dateTimeProvider.UtcNow);

            if (result.IsSuccess)
            {
                return;
            }

            var error = result.Error;
            context.AddFailure(new ValidationFailure(PropertyByErrorCode[error.Code], error.Description)
            {
                ErrorCode = error.Code
            });
        });

        RuleFor(command => command).CustomAsync(async (command, context, cancellationToken) =>
        {
            // Se envía al proveedor el número recortado, el mismo que se compara con el del contacto de emergencia.
            var phoneNumber = command.PhoneNumber.Trim();
            var phoneVerdict = await phoneVerifier.VerifyAsync(phoneNumber, cancellationToken);
            if (phoneVerdict == PhoneVerdict.Invalid)
            {
                AddFailure(context, nameof(CompletePatientProfileCommand.PhoneNumber), PatientErrors.PhoneInvalid);
            }

            // El contacto de emergencia es opcional: sin teléfono no hay nada que verificar.
            if (string.IsNullOrWhiteSpace(command.EmergencyContactPhone))
            {
                return;
            }

            // Si es el mismo número, se reutiliza el veredicto para no gastar otra consulta de cuota.
            var emergencyPhone = command.EmergencyContactPhone.Trim();
            var emergencyVerdict = emergencyPhone == phoneNumber
                ? phoneVerdict
                : await phoneVerifier.VerifyAsync(emergencyPhone, cancellationToken);
            if (emergencyVerdict == PhoneVerdict.Invalid)
            {
                AddFailure(
                    context,
                    nameof(CompletePatientProfileCommand.EmergencyContactPhone),
                    PatientErrors.EmergencyContactPhoneInvalid);
            }
        });
    }

    private static void AddFailure(
        ValidationContext<CompletePatientProfileCommand> context, string propertyName, Error error) =>
        context.AddFailure(new ValidationFailure(propertyName, error.Description) { ErrorCode = error.Code });
}
