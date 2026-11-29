using FluentValidation;
using FluentValidation.Results;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Domain.People.Doctors;

namespace SGCM.Data.Application.People.Commands.UpdateDoctorProfile;

public sealed class UpdateDoctorProfileCommandValidator : AbstractValidator<UpdateDoctorProfileCommand>
{
    private static readonly Dictionary<string, string> PropertyByErrorCode = new()
    {
        [DoctorErrors.PhoneNumberRequired.Code] = nameof(UpdateDoctorProfileCommand.PhoneNumber),
        [DoctorErrors.PhoneNumberTooLong.Code] = nameof(UpdateDoctorProfileCommand.PhoneNumber),
        [DoctorErrors.InvalidProvinceId.Code] = nameof(UpdateDoctorProfileCommand.ProvinceId),
        [DoctorErrors.InvalidMunicipalityId.Code] = nameof(UpdateDoctorProfileCommand.MunicipalityId),
        [DoctorErrors.AddressLineRequired.Code] = nameof(UpdateDoctorProfileCommand.AddressLine),
        [DoctorErrors.AddressLineTooLong.Code] = nameof(UpdateDoctorProfileCommand.AddressLine),
        [DoctorErrors.InvalidConsultationFee.Code] = nameof(UpdateDoctorProfileCommand.ConsultationFee),
        [DoctorErrors.InvalidYearsOfExperience.Code] = nameof(UpdateDoctorProfileCommand.YearsOfExperience),
        [DoctorErrors.BiographyRequired.Code] = nameof(UpdateDoctorProfileCommand.Biography),
        [DoctorErrors.BiographyTooLong.Code] = nameof(UpdateDoctorProfileCommand.Biography)
    };

    public UpdateDoctorProfileCommandValidator(IPhoneVerifier phoneVerifier)
    {
        // El proveedor externo tiene cuota: solo se llama si las reglas de formato ya pasaron.
        ClassLevelCascadeMode = CascadeMode.Stop;

        RuleFor(command => command).Custom((command, context) =>
        {
            var result = Doctor.ValidateProfessionalData(command.PhoneNumber, command.ProvinceId, command.MunicipalityId,
                command.AddressLine, command.ConsultationFee, command.YearsOfExperience, command.Biography);
            if (result.IsFailure)
            {
                var error = result.Error;
                context.AddFailure(new ValidationFailure(PropertyByErrorCode[error.Code], error.Description)
                {
                    ErrorCode = error.Code
                });
            }
        });

        RuleFor(command => command).CustomAsync(async (command, context, cancellationToken) =>
        {
            // Un teléfono ausente ya lo rechazó la regla de formato; aquí solo se verifica uno presente.
            if (command.PhoneNumber is not null
                && await phoneVerifier.VerifyAsync(command.PhoneNumber, cancellationToken) == PhoneVerdict.Invalid)
            {
                context.AddFailure(new ValidationFailure(
                    nameof(UpdateDoctorProfileCommand.PhoneNumber), DoctorErrors.PhoneNumberInvalid.Description)
                {
                    ErrorCode = DoctorErrors.PhoneNumberInvalid.Code
                });
            }
        });
    }
}
