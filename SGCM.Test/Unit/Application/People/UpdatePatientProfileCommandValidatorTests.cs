using FluentValidation.TestHelper;
using NSubstitute;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Application.People.Commands.UpdatePatientProfile;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.People.Patients;
using SGCM.Test.Common.Fakes;
using SGCM.Test.Common.Mothers;
using Shouldly;

namespace SGCM.Test.Unit.Application.People;

public class UpdatePatientProfileCommandValidatorTests
{
    private readonly IPhoneVerifier _phoneVerifier = Substitute.For<IPhoneVerifier>();
    private readonly UpdatePatientProfileCommandValidator _validator;

    public UpdatePatientProfileCommandValidatorTests()
    {
        _phoneVerifier.VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>()).Returns(PhoneVerdict.Accepted);
        _validator = new UpdatePatientProfileCommandValidator(new FakeDateTimeProvider(), _phoneVerifier);
    }

    [Fact]
    public async Task Validate_admite_solo_el_telefono()
    {
        (await _validator.TestValidateAsync(UpdatePatientProfileCommandMother.WithRequiredData())).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task Validate_admite_todos_los_datos()
    {
        (await _validator.TestValidateAsync(UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1)))
            .ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task Validate_admite_las_longitudes_maximas()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1) with
        {
            PhoneNumber = new string('1', 20),
            Address = new string('A', 250),
            EmergencyContactName = new string('A', 150),
            EmergencyContactPhone = new string('1', 20),
            PolicyNumber = new string('A', 50)
        };

        (await _validator.TestValidateAsync(command)).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Validate_sin_telefono_utiliza_el_error_del_dominio(string phoneNumber)
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData() with { PhoneNumber = phoneNumber };

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.PhoneNumber), PatientErrors.PhoneRequired);
    }

    [Fact]
    public async Task Validate_rechaza_telefono_de_21_caracteres()
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData() with { PhoneNumber = new string('1', 21) };

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.PhoneNumber), PatientErrors.PhoneTooLong);
    }

    [Fact]
    public async Task Validate_rechaza_direccion_de_251_caracteres()
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData() with { Address = new string('A', 251) };

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.Address), PatientErrors.AddressTooLong);
    }

    [Theory]
    [InlineData(UpdatePatientProfileCommandMother.NewEmergencyContactName, null)]
    [InlineData(null, UpdatePatientProfileCommandMother.NewEmergencyContactPhone)]
    public async Task Validate_rechaza_contacto_de_emergencia_incompleto(string? name, string? phone)
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData() with
        {
            EmergencyContactName = name,
            EmergencyContactPhone = phone
        };

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.EmergencyContactName),
            PatientErrors.IncompleteEmergencyContact);
    }

    [Fact]
    public async Task Validate_rechaza_proveedor_sin_numero_de_poliza()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1) with { PolicyNumber = null };

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.PolicyNumber), PatientErrors.PolicyNumberRequired);
    }

    [Fact]
    public async Task Validate_rechaza_poliza_de_51_caracteres()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1) with
        {
            PolicyNumber = new string('A', 51)
        };

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.PolicyNumber), PatientErrors.PolicyNumberTooLong);
    }

    [Fact]
    public async Task Validate_rechaza_id_de_proveedor_no_positivo()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 0);

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.InsuranceProviderId),
            PatientErrors.InvalidInsuranceProvider);
    }

    [Fact]
    public async Task Validate_rechaza_telefono_que_el_verificador_marca_invalido()
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData();
        _phoneVerifier.VerifyAsync(command.PhoneNumber, Arg.Any<CancellationToken>()).Returns(PhoneVerdict.Invalid);

        await AssertSingleError(command, nameof(UpdatePatientProfileCommand.PhoneNumber), PatientErrors.PhoneInvalid);
    }

    [Fact]
    public async Task Validate_rechaza_telefono_de_emergencia_que_el_verificador_marca_invalido()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);
        _phoneVerifier.VerifyAsync(command.EmergencyContactPhone!, Arg.Any<CancellationToken>())
            .Returns(PhoneVerdict.Invalid);

        await AssertSingleError(
            command,
            nameof(UpdatePatientProfileCommand.EmergencyContactPhone),
            PatientErrors.EmergencyContactPhoneInvalid);
    }

    [Fact]
    public async Task Validate_verifica_ambos_telefonos_cuando_hay_contacto_de_emergencia()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);

        await _validator.TestValidateAsync(command);

        await _phoneVerifier.Received(1).VerifyAsync(command.PhoneNumber, Arg.Any<CancellationToken>());
        await _phoneVerifier.Received(1).VerifyAsync(command.EmergencyContactPhone!, Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Validate_no_verifica_el_telefono_de_emergencia_si_viene_vacio(string? emergencyContactPhone)
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData() with
        {
            EmergencyContactPhone = emergencyContactPhone
        };

        await _validator.TestValidateAsync(command);

        await _phoneVerifier.Received(1).VerifyAsync(command.PhoneNumber, Arg.Any<CancellationToken>());
        await _phoneVerifier.Received(1).VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Validate_verifica_una_sola_vez_si_el_telefono_de_emergencia_es_el_mismo()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);
        command = command with { EmergencyContactPhone = $" {command.PhoneNumber} " };

        await _validator.TestValidateAsync(command);

        await _phoneVerifier.Received(1).VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Validate_reutiliza_el_veredicto_invalido_para_el_telefono_de_emergencia_repetido()
    {
        var command = UpdatePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);
        command = command with { EmergencyContactPhone = command.PhoneNumber };
        _phoneVerifier.VerifyAsync(command.PhoneNumber, Arg.Any<CancellationToken>()).Returns(PhoneVerdict.Invalid);

        var result = await _validator.TestValidateAsync(command);

        result.Errors.Select(failure => failure.ErrorCode).ShouldBe(
            [PatientErrors.PhoneInvalid.Code, PatientErrors.EmergencyContactPhoneInvalid.Code], ignoreOrder: true);
        await _phoneVerifier.Received(1).VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Validate_no_llama_al_verificador_si_falla_una_regla_de_formato()
    {
        var command = UpdatePatientProfileCommandMother.WithRequiredData() with { PhoneNumber = new string('1', 21) };

        await _validator.TestValidateAsync(command);

        await _phoneVerifier.DidNotReceiveWithAnyArgs().VerifyAsync(default!, default);
    }

    private async Task AssertSingleError(UpdatePatientProfileCommand command, string propertyName, Error error)
    {
        var failure = (await _validator.TestValidateAsync(command)).Errors.ShouldHaveSingleItem();
        failure.PropertyName.ShouldBe(propertyName);
        failure.ErrorCode.ShouldBe(error.Code);
        failure.ErrorMessage.ShouldBe(error.Description);
    }
}
