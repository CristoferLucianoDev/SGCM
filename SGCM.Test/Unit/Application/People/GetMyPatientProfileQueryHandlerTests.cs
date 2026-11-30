using NSubstitute;
using Shouldly;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.People.Queries.GetMyPatientProfile;
using SGCM.Data.Domain.People.Patients;

namespace SGCM.Test.Unit.Application.People;

public sealed class GetMyPatientProfileQueryHandlerTests
{
    private const int UserId = 17;

    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly IMyPatientProfileReader _reader = Substitute.For<IMyPatientProfileReader>();
    private readonly GetMyPatientProfileQueryHandler _handler;

    public GetMyPatientProfileQueryHandlerTests()
    {
        _currentUser.UserId.Returns(UserId);
        _handler = new GetMyPatientProfileQueryHandler(_currentUser, _reader);
    }

    [Fact]
    public async Task Devuelve_el_perfil_del_paciente_autenticado()
    {
        var profile = new MyPatientProfileDto(
            "ana@correo.com", "Ana", "Pérez", new DateOnly(1990, 5, 17), "8095550100", "Calle 1",
            "María", "8095550101", new MyPatientProfileDto.InsuranceProviderReference(4, "ARS Humano"), "POL-1");
        _reader.GetByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns(profile);

        var result = await _handler.HandleAsync(new GetMyPatientProfileQuery(), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBe(profile);
    }

    [Fact]
    public async Task Siempre_lee_el_perfil_del_usuario_de_la_sesion()
    {
        _reader.GetByUserIdAsync(Arg.Any<int>(), Arg.Any<CancellationToken>()).Returns((MyPatientProfileDto?)null);

        await _handler.HandleAsync(new GetMyPatientProfileQuery(), CancellationToken.None);

        await _reader.Received(1).GetByUserIdAsync(UserId, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Sin_perfil_responde_ProfileNotFound()
    {
        _reader.GetByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((MyPatientProfileDto?)null);

        var result = await _handler.HandleAsync(new GetMyPatientProfileQuery(), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        result.Error.ShouldBe(PatientErrors.ProfileNotFound);
    }

    [Fact]
    public async Task Una_cancelacion_previa_no_consulta_al_lector()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();

        await Should.ThrowAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new GetMyPatientProfileQuery(), cancellation.Token));

        _reader.ReceivedCalls().ShouldBeEmpty();
    }
}
