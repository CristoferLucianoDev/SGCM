using FluentValidation.TestHelper;
using NSubstitute;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Application.Identity.Commands.RegisterPatientAccount;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using Shouldly;

namespace SGCM.Test.Unit.Application.Identity;

public sealed class RegisterPatientAccountCommandValidatorTests
{
    private const string ValidEmail = "paciente@correo.com";
    private const string ValidPassword = "Secreta123";

    private readonly IEmailVerifier _emailVerifier = Substitute.For<IEmailVerifier>();
    private readonly RegisterPatientAccountCommandValidator _validator;

    public RegisterPatientAccountCommandValidatorTests()
    {
        _emailVerifier.VerifyAsync(Arg.Any<string>(), Arg.Any<CancellationToken>()).Returns(EmailVerdict.Accepted);
        _validator = new RegisterPatientAccountCommandValidator(_emailVerifier);
    }

    [Fact]
    public async Task Validate_ValidCommand_HasNoErrors()
    {
        var result = await _validator.TestValidateAsync(new RegisterPatientAccountCommand(ValidEmail, ValidPassword));

        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("no-es-un-correo")]
    public async Task Validate_InvalidEmail_FailsWithInvalidEmail(string email)
    {
        var result = await _validator.TestValidateAsync(new RegisterPatientAccountCommand(email, ValidPassword));

        result.ShouldHaveValidationErrorFor(command => command.Email)
            .WithErrorCode(CommonErrors.InvalidEmail.Code);
    }

    [Fact]
    public async Task Validate_EmailLongerThanMaximum_FailsWithInvalidEmail()
    {
        var email = new string('a', 246) + "@correo.com";

        var result = await _validator.TestValidateAsync(new RegisterPatientAccountCommand(email, ValidPassword));

        result.ShouldHaveValidationErrorFor(command => command.Email)
            .WithErrorCode(CommonErrors.InvalidEmail.Code);
    }

    [Fact]
    public async Task Validate_PasswordShorterThanMinimum_FailsWithPasswordTooShort()
    {
        var password = new string('a', Password.MinLength - 1);

        var result = await _validator.TestValidateAsync(new RegisterPatientAccountCommand(ValidEmail, password));

        result.ShouldHaveValidationErrorFor(command => command.Password)
            .WithErrorCode(UserErrors.PasswordTooShort.Code);
    }

    [Fact]
    public async Task Validate_PasswordLongerThanMaximum_FailsWithPasswordTooLong()
    {
        var password = new string('a', Password.MaxLength + 1);

        var result = await _validator.TestValidateAsync(new RegisterPatientAccountCommand(ValidEmail, password));

        result.ShouldHaveValidationErrorFor(command => command.Password)
            .WithErrorCode(UserErrors.PasswordTooLong.Code);
    }

    [Theory]
    [InlineData(EmailVerdict.Undeliverable, "User.UndeliverableEmail")]
    [InlineData(EmailVerdict.Disposable, "User.DisposableEmail")]
    public async Task Validate_EmailRejectedByVerifier_FailsOnEmailWithVerdictError(EmailVerdict verdict, string errorCode)
    {
        _emailVerifier.VerifyAsync(ValidEmail, Arg.Any<CancellationToken>()).Returns(verdict);

        var result = await _validator.TestValidateAsync(new RegisterPatientAccountCommand(ValidEmail, ValidPassword));

        result.ShouldHaveValidationErrorFor(command => command.Email).WithErrorCode(errorCode);
    }

    [Fact]
    public async Task Validate_ValidFormat_VerifiesTheEmail()
    {
        await _validator.TestValidateAsync(new RegisterPatientAccountCommand(ValidEmail, ValidPassword));

        await _emailVerifier.Received(1).VerifyAsync(ValidEmail, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Validate_InvalidEmailFormat_DoesNotCallTheVerifier()
    {
        await _validator.TestValidateAsync(new RegisterPatientAccountCommand("no-es-un-correo", ValidPassword));

        await _emailVerifier.DidNotReceiveWithAnyArgs().VerifyAsync(default!, default);
    }

    [Fact]
    public async Task Validate_InvalidPassword_DoesNotCallTheVerifier()
    {
        var password = new string('a', Password.MinLength - 1);

        await _validator.TestValidateAsync(new RegisterPatientAccountCommand(ValidEmail, password));

        await _emailVerifier.DidNotReceiveWithAnyArgs().VerifyAsync(default!, default);
    }

    [Fact]
    public void ToString_DoesNotExposePassword()
    {
        var command = new RegisterPatientAccountCommand(ValidEmail, ValidPassword);

        command.ToString().ShouldNotContain(ValidPassword);
    }
}