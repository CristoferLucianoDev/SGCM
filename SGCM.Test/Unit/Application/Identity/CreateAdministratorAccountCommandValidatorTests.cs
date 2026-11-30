using SGCM.Data.Application.Identity.Commands.CreateAdministratorAccount;
using Shouldly;

namespace SGCM.Test.Unit.Application.Identity;

public sealed class CreateAdministratorAccountCommandValidatorTests
{
    private const string ValidEmail = "admin@correo.com";
    private const string ValidPassword = "Clave-del-admin-1";

    private readonly CreateAdministratorAccountCommandValidator _validator = new();

    [Fact]
    public void Un_correo_y_una_contrasena_validos_pasan()
    {
        _validator.Validate(new CreateAdministratorAccountCommand(ValidEmail, ValidPassword)).IsValid.ShouldBeTrue();
    }

    [Theory]
    [InlineData("")]
    [InlineData("no-es-un-correo")]
    public void Un_correo_invalido_se_rechaza_con_el_codigo_del_value_object(string email)
    {
        var result = _validator.Validate(new CreateAdministratorAccountCommand(email, ValidPassword));

        result.IsValid.ShouldBeFalse();
        result.Errors.ShouldHaveSingleItem().PropertyName.ShouldBe(nameof(CreateAdministratorAccountCommand.Email));
    }

    [Theory]
    [InlineData(null, "User.PasswordTooShort")]
    [InlineData("", "User.PasswordTooShort")]
    [InlineData("1234567", "User.PasswordTooShort")]
    [InlineData("12345678", null)]
    [InlineData("  clave  ", null)]
    public void Aplica_la_politica_de_longitud_sin_normalizar(string? password, string? error)
    {
        var result = _validator.Validate(new CreateAdministratorAccountCommand(ValidEmail, password!));

        result.IsValid.ShouldBe(error is null);
        if (error is not null) result.Errors.ShouldHaveSingleItem().ErrorCode.ShouldBe(error);
    }

    [Theory]
    [InlineData(128, true)]
    [InlineData(129, false)]
    public void Respeta_el_maximo_de_la_politica(int length, bool valid)
    {
        var result = _validator.Validate(new CreateAdministratorAccountCommand(ValidEmail, new string('x', length)));

        result.IsValid.ShouldBe(valid);
        if (!valid) result.Errors.ShouldHaveSingleItem().ErrorCode.ShouldBe("User.PasswordTooLong");
    }
}
