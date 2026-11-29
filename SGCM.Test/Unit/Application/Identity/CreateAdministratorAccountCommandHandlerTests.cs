using NSubstitute;
using Shouldly;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Application.Identity.Commands.CreateAdministratorAccount;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Test.Common.Mothers;

namespace SGCM.Test.Unit.Application.Identity;

public sealed class CreateAdministratorAccountCommandHandlerTests
{
    private const string AdministratorEmail = "admin@correo.com";
    private const string ChosenPassword = "Clave-del-admin-1";
    private const string ChosenPasswordHash = "hash-elegido";

    private readonly IUserRepository _userRepository = Substitute.For<IUserRepository>();
    private readonly IPasswordHasher _passwordHasher = Substitute.For<IPasswordHasher>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly CreateAdministratorAccountCommandHandler _handler;

    public CreateAdministratorAccountCommandHandlerTests()
    {
        _passwordHasher.Hash(Arg.Any<Password>()).Returns(ChosenPasswordHash);

        _handler = new CreateAdministratorAccountCommandHandler(_userRepository, _passwordHasher, _unitOfWork);
    }

    [Fact]
    public async Task Un_correo_nuevo_crea_el_administrador_con_la_contrasena_elegida()
    {
        var result = await _handler.HandleAsync(
            new CreateAdministratorAccountCommand(AdministratorEmail, ChosenPassword), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        _passwordHasher.Received(1).Hash(Arg.Is<Password>(password => password.Value == ChosenPassword));
        _userRepository.Received(1).Add(Arg.Is<User>(user =>
            user.Role == UserRole.Administrator
            && user.Email.Value == AdministratorEmail
            && user.PasswordHash == ChosenPasswordHash
            && !user.MustChangePassword
            && user.IsEmailConfirmed
            && user.IsActive));
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Devuelve_el_id_del_usuario_guardado()
    {
        User? added = null;
        _userRepository.When(repository => repository.Add(Arg.Any<User>())).Do(call => added = call.Arg<User>());

        var result = await _handler.HandleAsync(
            new CreateAdministratorAccountCommand(AdministratorEmail, ChosenPassword), CancellationToken.None);

        result.Value.ShouldBe(added.ShouldNotBeNull().Id);
    }

    [Fact]
    public async Task Un_correo_existente_responde_EmailAlreadyInUse_sin_crear_nada()
    {
        _userRepository
            .GetByEmailAsync(Arg.Any<Email>(), Arg.Any<CancellationToken>())
            .Returns(UserMother.Confirmed());

        var result = await _handler.HandleAsync(
            new CreateAdministratorAccountCommand(AdministratorEmail, ChosenPassword), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        result.Error.ShouldBe(UserErrors.EmailAlreadyInUse);
        _passwordHasher.DidNotReceive().Hash(Arg.Any<Password>());
        _userRepository.DidNotReceive().Add(Arg.Any<User>());
        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Un_correo_invalido_responde_error_sin_consultar_el_repositorio()
    {
        var result = await _handler.HandleAsync(
            new CreateAdministratorAccountCommand("no-es-un-correo", ChosenPassword), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        await _userRepository.DidNotReceive().GetByEmailAsync(Arg.Any<Email>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Una_contrasena_corta_responde_PasswordTooShort_sin_crear_nada()
    {
        var result = await _handler.HandleAsync(
            new CreateAdministratorAccountCommand(AdministratorEmail, "corta"), CancellationToken.None);

        result.Error.ShouldBe(UserErrors.PasswordTooShort);
        _userRepository.DidNotReceive().Add(Arg.Any<User>());
    }

    [Fact]
    public void El_comando_oculta_la_contrasena_en_ToString()
    {
        var command = new CreateAdministratorAccountCommand(AdministratorEmail, ChosenPassword);

        command.ToString().ShouldNotContain(ChosenPassword);
        command.ToString().ShouldContain(AdministratorEmail);
    }
}
