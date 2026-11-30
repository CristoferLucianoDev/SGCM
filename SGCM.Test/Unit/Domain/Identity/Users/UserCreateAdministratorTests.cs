using SGCM.Data.Domain.Common.Exceptions;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Domain.Identity.Users;
using Shouldly;

namespace SGCM.Test.Unit.Domain.Identity.Users;

/// <summary>
/// Pruebas de <see cref="User.CreateAdministrator"/>.
/// </summary>
public class UserCreateAdministratorTests
{
    private static readonly Email AdministratorEmail = Email.Create("admin@correo.com").Value;

    [Fact]
    public void CreateAdministrator_crea_un_administrador_confirmado_activo_y_sin_cambio_obligatorio()
    {
        var user = User.CreateAdministrator(AdministratorEmail, "hash-elegido");

        user.Role.ShouldBe(UserRole.Administrator);
        user.IsEmailConfirmed.ShouldBeTrue();
        user.IsActive.ShouldBeTrue();
        user.MustChangePassword.ShouldBeFalse();
        user.PasswordHash.ShouldBe("hash-elegido");
        user.Email.ShouldBe(AdministratorEmail);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void CreateAdministrator_no_deja_paso_pendiente(bool hasProfile)
    {
        var user = User.CreateAdministrator(AdministratorEmail, "hash-elegido");

        user.GetPendingStep(hasProfile).ShouldBeNull();
    }

    [Fact]
    public void CreateAdministrator_no_emite_tokens_ni_eventos()
    {
        var user = User.CreateAdministrator(AdministratorEmail, "hash-elegido");

        user.Tokens.ShouldBeEmpty();
        user.DomainEvents.ShouldBeEmpty();
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void CreateAdministrator_sin_hash_lanza_DomainException(string passwordHash)
    {
        Should.Throw<DomainException>(() => User.CreateAdministrator(AdministratorEmail, passwordHash));
    }

    [Fact]
    public void CreateAdministrator_sin_correo_lanza_ArgumentNullException()
    {
        Should.Throw<ArgumentNullException>(() => User.CreateAdministrator(null!, "hash-elegido"));
    }
}
