using NSubstitute;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;
using Shouldly;

namespace SGCM.Test.Unit.Application.Scheduling;

/// <summary>Pruebas de <see cref="ListAvailabilitySeriesQueryHandler"/>.</summary>
public sealed class ListAvailabilitySeriesQueryHandlerTests
{
    private const int UserId = 42;
    private const int DoctorId = 7;

    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly IActiveDoctorReader _doctors = Substitute.For<IActiveDoctorReader>();
    private readonly IAvailabilitySeriesListReader _reader = Substitute.For<IAvailabilitySeriesListReader>();

    public ListAvailabilitySeriesQueryHandlerTests()
    {
        _currentUser.IsAuthenticated.Returns(true);
        _currentUser.IsInRole(UserRole.Doctor).Returns(true);
        _currentUser.UserId.Returns(UserId);
        _doctors.FindActiveDoctorIdByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((int?)DoctorId);
    }

    [Fact]
    public async Task Devuelve_las_series_que_entrega_el_lector_para_el_medico_de_la_sesion()
    {
        IReadOnlyList<AvailabilitySeriesDto> series =
        [
            new(1, [1, 3], new TimeOnly(8, 0), new TimeOnly(14, 0), new DateOnly(2027, 1, 4), null, true),
            new(2, [2], new TimeOnly(9, 0), new TimeOnly(15, 0), new DateOnly(2027, 2, 1), new DateOnly(2027, 3, 1), false)
        ];
        _reader.ListByDoctorAsync(DoctorId, Arg.Any<CancellationToken>()).Returns(series);

        var result = await Handle();

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBeSameAs(series);
    }

    [Fact]
    public async Task El_medico_sale_siempre_de_la_sesion_y_nunca_de_la_consulta()
    {
        _reader.ListByDoctorAsync(Arg.Any<int>(), Arg.Any<CancellationToken>()).Returns([]);

        await Handle();

        await _doctors.Received(1).FindActiveDoctorIdByUserIdAsync(UserId, Arg.Any<CancellationToken>());
        await _reader.Received(1).ListByDoctorAsync(DoctorId, Arg.Any<CancellationToken>());
        typeof(ListAvailabilitySeriesQuery).GetProperties().ShouldBeEmpty();
    }

    [Fact]
    public async Task Un_medico_sin_series_recibe_una_lista_vacia()
    {
        _reader.ListByDoctorAsync(DoctorId, Arg.Any<CancellationToken>()).Returns([]);

        (await Handle()).Value.ShouldBeEmpty();
    }

    [Fact]
    public async Task Un_medico_sin_perfil_activo_recibe_Doctor_NotFound_sin_leer()
    {
        _doctors.FindActiveDoctorIdByUserIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((int?)null);

        var result = await Handle();

        result.Error.ShouldBe(DoctorErrors.NotFound);
        await _reader.DidNotReceive().ListByDoctorAsync(Arg.Any<int>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Sin_sesion_o_con_otro_rol_recibe_Doctor_NotFound_sin_leer()
    {
        _currentUser.IsInRole(UserRole.Doctor).Returns(false);

        var result = await Handle();

        result.Error.ShouldBe(DoctorErrors.NotFound);
        await _doctors.DidNotReceive().FindActiveDoctorIdByUserIdAsync(Arg.Any<int>(), Arg.Any<CancellationToken>());
        await _reader.DidNotReceive().ListByDoctorAsync(Arg.Any<int>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Una_cancelacion_pedida_lanza_OperationCanceledException()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();

        await Should.ThrowAsync<OperationCanceledException>(() =>
            new ListAvailabilitySeriesQueryHandler(_currentUser, _doctors, _reader)
                .HandleAsync(new ListAvailabilitySeriesQuery(), cancellation.Token));
    }

    private Task<Result<IReadOnlyList<AvailabilitySeriesDto>>> Handle() =>
        new ListAvailabilitySeriesQueryHandler(_currentUser, _doctors, _reader)
            .HandleAsync(new ListAvailabilitySeriesQuery(), CancellationToken.None);
}
