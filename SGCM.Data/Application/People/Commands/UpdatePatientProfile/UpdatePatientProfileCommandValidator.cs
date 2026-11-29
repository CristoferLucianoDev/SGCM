using FluentValidation;
using FluentValidation.Results;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.People.Patients;

namespace SGCM.Data.Application.People.Commands.UpdatePatientProfile;

/// <summary>
/// Rechaza los datos antes de llegar al handler si no son válidos. Las reglas viven en
/// <see cref="Patient.Create"/>; el validador solo las aplica para fallar pronto. Al final consulta al
/// proveedor externo si los teléfonos son válidos.
/// </summary>
public sealed class UpdatePatientProfileCommandValidator : AbstractValidator<UpdatePatientProfileCommand>
{
    // El comando no trae identidad, que no cambia; estos valores válidos solo completan Create
    // para validar los datos editables.
    private const int AnyValidUserId = 1;
    private const string AnyValidName = "Paciente";
    private static readonly DateOnly AnyValidBirthDate = new(2000, 1, 1);

    private static readonly Dictionary<string, string> PropertyByErrorCode = new()
    {
        [PatientErrors.PhoneRequired.Code] = nameof(UpdatePatientProfileCommand.PhoneNumber),
        [PatientErrors.PhoneTooLong.Code] = nameof(UpdatePatientProfileCommand.PhoneNumber),
        [PatientErrors.AddressTooLong.Code] = nameof(UpdatePatientProfileCommand.Address),
        [PatientErrors.IncompleteEmergencyContact.Code] = nameof(UpdatePatientProfileCommand.EmergencyContactName),
        [PatientErrors.EmergencyContactNameTooLong.Code] = nameof(UpdatePatientProfileCommand.EmergencyContactName),
        [PatientErrors.EmergencyContactPhoneTooLong.Code] = nameof(UpdatePatientProfileCommand.EmergencyContactPhone),
        [PatientErrors.InvalidInsuranceProvider.Code] = nameof(UpdatePatientProfileCommand.InsuranceProviderId),
        [PatientErrors.PolicyNumberRequired.Code] = nameof(UpdatePatientProfileCommand.PolicyNumber),
        [PatientErrors.PolicyNumberTooLong.Code] = nameof(UpdatePatientProfileCommand.PolicyNumber)
    };

    public UpdatePatientProfileCommandValidator(IDateTimeProvider dateTimeProvider, IPhoneVerifier phoneVerifier)
    {
        // El proveedor externo tiene cuota: solo se llama si las reglas de formato ya pasaron.
        ClassLevelCascadeMode = CascadeMode.Stop;

        RuleFor(command => command).Custom((command, context) =>
        {
            var result = Patient.Create(
                AnyValidUserId,
                AnyValidName,
                AnyValidName,
                AnyValidBirthDate,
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
                AddFailure(context, nameof(UpdatePatientProfileCommand.PhoneNumber), PatientErrors.PhoneInvalid);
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
                    nameof(UpdatePatientProfileCommand.EmergencyContactPhone),
                    PatientErrors.EmergencyContactPhoneInvalid);
            }
        });
    }

    private static void AddFailure(
        ValidationContext<UpdatePatientProfileCommand> context, string propertyName, Error error) =>
        context.AddFailure(new ValidationFailure(propertyName, error.Description) { ErrorCode = error.Code });
}
