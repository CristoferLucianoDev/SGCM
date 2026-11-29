using FluentValidation.TestHelper;
using NSubstitute;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Application.People.Commands.CompletePatientProfile;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.People.Patients;
using SGCM.Test.Common.Fakes;
using SGCM.Test.Common.Mothers;
using Shouldly;

namespace SGCM.Test.Unit.Application.People;

public class CompletePatientProfileCommandValidatorTests
{
    private readonly FakeDateTimeProvider _clock = new();
    private readonly IPhoneVerifier _phoneVerifier = Substitute.For<IPhoneVerifier>();
    private readonly CompletePatientProfileCommandValidator _validator;

    public CompletePatientProfileCommandValidatorTests()
    {
        _phoneVerifier.VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>()).Returns(PhoneVerdict.Accepted);
        _validator = new CompletePatientProfileCommandValidator(_clock, _phoneVerifier);
    }

    private DateOnly Today => DateOnly.FromDateTime(_clock.UtcNow.UtcDateTime);

    [Fact]
    public async Task Validate_admite_solo_los_datos_obligatorios()
    {
        (await _validator.TestValidateAsync(CompletePatientProfileCommandMother.WithRequiredData())).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task Validate_admite_todos_los_datos()
    {
        (await _validator.TestValidateAsync(CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1)))
            .ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task Validate_admite_las_longitudes_maximas()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1) with
        {
            FirstName = new string('A', 100),
            LastName = new string('A', 100),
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
    public async Task Validate_sin_nombre_utiliza_el_error_del_dominio(string firstName)
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { FirstName = firstName });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.FirstName), PatientErrors.FirstNameRequired);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Validate_sin_apellido_utiliza_el_error_del_dominio(string lastName)
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { LastName = lastName });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.LastName), PatientErrors.LastNameRequired);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Validate_sin_telefono_utiliza_el_error_del_dominio(string phoneNumber)
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { PhoneNumber = phoneNumber });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.PhoneNumber), PatientErrors.PhoneRequired);
    }

    [Fact]
    public async Task Validate_rechaza_nombre_de_101_caracteres()
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { FirstName = new string('A', 101) });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.FirstName), PatientErrors.FirstNameTooLong);
    }

    [Fact]
    public async Task Validate_rechaza_apellido_de_101_caracteres()
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { LastName = new string('A', 101) });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.LastName), PatientErrors.LastNameTooLong);
    }

    [Fact]
    public async Task Validate_rechaza_telefono_de_21_caracteres()
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { PhoneNumber = new string('1', 21) });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.PhoneNumber), PatientErrors.PhoneTooLong);
    }

    [Fact]
    public async Task Validate_rechaza_direccion_de_251_caracteres()
    {
        var result = await ValidateAsync(CompletePatientProfileCommandMother.WithRequiredData() with { Address = new string('A', 251) });

        AssertSingleError(result, nameof(CompletePatientProfileCommand.Address), PatientErrors.AddressTooLong);
    }

    [Fact]
    public async Task Validate_rechaza_poliza_de_51_caracteres()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1) with { PolicyNumber = new string('A', 51) };

        AssertSingleError(await ValidateAsync(command), nameof(CompletePatientProfileCommand.PolicyNumber), PatientErrors.PolicyNumberTooLong);
    }

    [Fact]
    public async Task Validate_admite_nacer_hoy()
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData() with { BirthDate = Today };

        (await _validator.TestValidateAsync(command)).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task Validate_rechaza_fecha_de_nacimiento_futura()
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData() with { BirthDate = Today.AddDays(1) };

        AssertSingleError(await ValidateAsync(command), nameof(CompletePatientProfileCommand.BirthDate), PatientErrors.InvalidBirthDate);
    }

    [Fact]
    public async Task Validate_rechaza_fecha_de_nacimiento_ausente()
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData() with { BirthDate = default };

        AssertSingleError(await ValidateAsync(command), nameof(CompletePatientProfileCommand.BirthDate), PatientErrors.InvalidBirthDate);
    }

    [Theory]
    [InlineData(PatientMother.DefaultEmergencyContactName, null)]
    [InlineData(null, PatientMother.DefaultEmergencyContactPhone)]
    public async Task Validate_rechaza_contacto_de_emergencia_incompleto(string? name, string? phone)
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData() with
        {
            EmergencyContactName = name,
            EmergencyContactPhone = phone
        };

        AssertSingleError(await ValidateAsync(command), nameof(CompletePatientProfileCommand.EmergencyContactName),
            PatientErrors.IncompleteEmergencyContact);
    }

    [Fact]
    public async Task Validate_rechaza_proveedor_sin_numero_de_poliza()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1) with { PolicyNumber = null };

        AssertSingleError(await ValidateAsync(command), nameof(CompletePatientProfileCommand.PolicyNumber), PatientErrors.PolicyNumberRequired);
    }

    [Fact]
    public async Task Validate_rechaza_id_de_proveedor_no_positivo()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 0);

        AssertSingleError(await ValidateAsync(command), nameof(CompletePatientProfileCommand.InsuranceProviderId),
            PatientErrors.InvalidInsuranceProvider);
    }

    [Fact]
    public async Task Validate_conserva_la_prioridad_del_primer_error_del_dominio()
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData() with { FirstName = "", PhoneNumber = "" };

        (await ValidateAsync(command)).Errors.ShouldHaveSingleItem().ErrorCode.ShouldBe(PatientErrors.FirstNameRequired.Code);
    }

    [Fact]
    public async Task Validate_rechaza_telefono_que_el_verificador_marca_invalido()
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData();
        _phoneVerifier.VerifyAsync(command.PhoneNumber, Arg.Any<CancellationToken>()).Returns(PhoneVerdict.Invalid);

        var result = await ValidateAsync(command);

        AssertSingleError(result, nameof(CompletePatientProfileCommand.PhoneNumber), PatientErrors.PhoneInvalid);
    }

    [Fact]
    public async Task Validate_rechaza_telefono_de_emergencia_que_el_verificador_marca_invalido()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);
        _phoneVerifier.VerifyAsync(command.EmergencyContactPhone!, Arg.Any<CancellationToken>())
            .Returns(PhoneVerdict.Invalid);

        var result = await ValidateAsync(command);

        AssertSingleError(
            result,
            nameof(CompletePatientProfileCommand.EmergencyContactPhone),
            PatientErrors.EmergencyContactPhoneInvalid);
    }

    [Fact]
    public async Task Validate_verifica_ambos_telefonos_cuando_hay_contacto_de_emergencia()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);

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
        var command = CompletePatientProfileCommandMother.WithRequiredData() with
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
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);
        command = command with { EmergencyContactPhone = $" {command.PhoneNumber} " };

        await _validator.TestValidateAsync(command);

        await _phoneVerifier.Received(1).VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Validate_reutiliza_el_veredicto_invalido_para_el_telefono_de_emergencia_repetido()
    {
        var command = CompletePatientProfileCommandMother.WithAllData(insuranceProviderId: 1);
        command = command with { EmergencyContactPhone = command.PhoneNumber };
        _phoneVerifier.VerifyAsync(command.PhoneNumber, Arg.Any<CancellationToken>()).Returns(PhoneVerdict.Invalid);

        var result = await ValidateAsync(command);

        result.Errors.Select(failure => failure.ErrorCode).ShouldBe(
            [PatientErrors.PhoneInvalid.Code, PatientErrors.EmergencyContactPhoneInvalid.Code], ignoreOrder: true);
        await _phoneVerifier.Received(1).VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Validate_no_llama_al_verificador_si_falla_una_regla_de_formato()
    {
        var command = CompletePatientProfileCommandMother.WithRequiredData() with { FirstName = "" };

        await _validator.TestValidateAsync(command);

        await _phoneVerifier.DidNotReceiveWithAnyArgs().VerifyAsync(default!, default);
    }

    private async Task<TestValidationResult<CompletePatientProfileCommand>> ValidateAsync(
        CompletePatientProfileCommand command) =>
        await _validator.TestValidateAsync(command);

    private static void AssertSingleError(
        TestValidationResult<CompletePatientProfileCommand> result, string propertyName, Error error)
    {
        var failure = result.Errors.ShouldHaveSingleItem();
        failure.PropertyName.ShouldBe(propertyName);
        failure.ErrorCode.ShouldBe(error.Code);
        failure.ErrorMessage.ShouldBe(error.Description);
    }
}
