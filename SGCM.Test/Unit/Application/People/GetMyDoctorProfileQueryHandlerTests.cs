using NSubstitute;
using Shouldly;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.People.Queries.GetMyDoctorProfile;
using SGCM.Data.Domain.People.Doctors;

namespace SGCM.Test.Unit.Application.People;

public sealed class GetMyDoctorProfileQueryHandlerTests
{
    private const int UserId = 23;

    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly IMyDoctorProfileReader _reader = Substitute.For<IMyDoctorProfileReader>();
    private readonly GetMyDoctorProfileQueryHandler _handler;

    public GetMyDoctorProfileQueryHandlerTests()
    {
        _currentUser.UserId.Returns(UserId);
        _handler = new GetMyDoctorProfileQueryHandler(_currentUser, _reader);
    }

    [Fact]
    public async Task Devuelve_el_perfil_del_medico_autenticado_con_sus_especialidades_y_su_estado()
    {
        var profile = new MyDoctorProfileDto(
            "luis@correo.com", "Luis", "Pérez", "LIC-1", "8095550100",
            new MyDoctorProfileDto.Reference(1, "Distrito Nacional"),
            new MyDoctorProfileDto.Reference(11, "Santo Domingo de Guzmán"),
            "Calle 1", 1500.50m, 10, "Biografía.",
            [new MyDoctorProfileDto.SpecialtyItem(2, "Cardiología", true), new MyDoctorProfileDto.SpecialtyItem(3, "Pediatría", false)]);
        _reader.GetByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns(profile);

        var result = await _handler.HandleAsync(new GetMyDoctorProfileQuery(), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBe(profile);
    }

    [Fact]
    public async Task Siempre_lee_el_perfil_del_usuario_de_la_sesion()
    {
        _reader.GetByUserIdAsync(Arg.Any<int>(), Arg.Any<CancellationToken>()).Returns((MyDoctorProfileDto?)null);

        await _handler.HandleAsync(new GetMyDoctorProfileQuery(), CancellationToken.None);

        await _reader.Received(1).GetByUserIdAsync(UserId, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Sin_perfil_responde_NotFound_del_medico()
    {
        _reader.GetByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((MyDoctorProfileDto?)null);

        var result = await _handler.HandleAsync(new GetMyDoctorProfileQuery(), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        result.Error.ShouldBe(DoctorErrors.NotFound);
    }

    [Fact]
    public async Task Una_cancelacion_previa_no_consulta_al_lector()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();

        await Should.ThrowAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new GetMyDoctorProfileQuery(), cancellation.Token));

        _reader.ReceivedCalls().ShouldBeEmpty();
    }
}
