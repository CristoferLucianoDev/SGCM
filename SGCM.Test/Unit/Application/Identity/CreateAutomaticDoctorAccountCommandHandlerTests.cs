using NSubstitute;
using Shouldly;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Application.Identity.Commands.CreateAutomaticDoctorAccount;
using SGCM.Data.Domain.Identity.Users;

namespace SGCM.Test.Unit.Application.Identity;

public sealed class CreateAutomaticDoctorAccountCommandHandlerTests
{
    private const string PasswordHash = "hash-temporal";

    private readonly IUserRepository _userRepository = Substitute.For<IUserRepository>();
    private readonly IPasswordHasher _passwordHasher = Substitute.For<IPasswordHasher>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly CreateAutomaticDoctorAccountCommandHandler _handler;

    public CreateAutomaticDoctorAccountCommandHandlerTests()
    {
        _passwordHasher.Hash(Arg.Any<Password>()).Returns(PasswordHash);
        _handler = new CreateAutomaticDoctorAccountCommandHandler(_userRepository, _passwordHasher, _unitOfWork);
    }

    [Theory]
    [InlineData(1, "medico1@sgcm.com.do", "sgcm#0001")]
    [InlineData(2, "medico2@sgcm.com.do", "sgcm#0002")]
    [InlineData(10000, "medico10000@sgcm.com.do", "sgcm#10000")]
    [InlineData(AutomaticDoctorAccount.MaxNumber, "medico999999999@sgcm.com.do", "sgcm#999999999")]
    public async Task El_numero_reservado_define_el_correo_y_la_contrasena_temporal(
        int number, string email, string password)
    {
        _userRepository.ReserveNextAutomaticDoctorNumberAsync(Arg.Any<CancellationToken>()).Returns(number);

        var result = await _handler.HandleAsync(new CreateAutomaticDoctorAccountCommand(), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.Email.ShouldBe(email);
        result.Value.TemporaryPassword.ShouldBe(password);

        _passwordHasher.Received(1).Hash(Arg.Is<Password>(value => value.Value == password));
        _userRepository.Received(1).Add(Arg.Is<User>(user =>
            user.Email.Value == email
            && user.Role == UserRole.Doctor
            && user.PasswordHash == PasswordHash
            && user.MustChangePassword
            && user.IsEmailConfirmed));
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Sin_numeros_disponibles_responde_el_error_de_agotamiento_sin_crear_nada()
    {
        _userRepository.ReserveNextAutomaticDoctorNumberAsync(Arg.Any<CancellationToken>())
            .Returns(AutomaticDoctorAccount.MaxNumber + 1);

        var result = await _handler.HandleAsync(new CreateAutomaticDoctorAccountCommand(), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        result.Error.ShouldBe(UserErrors.AutomaticDoctorNumbersExhausted);
        _passwordHasher.DidNotReceive().Hash(Arg.Any<Password>());
        _userRepository.DidNotReceive().Add(Arg.Any<User>());
        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }
}
