using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using NSubstitute;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;
using SGCM.Web.Api.Controllers.Scheduling;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Scheduling;
using Shouldly;

namespace SGCM.Test.Unit.Web;

/// <summary>Pruebas de la acción de listar series de <see cref="AvailabilitySeriesController"/>.</summary>
public sealed class AvailabilitySeriesListControllerTests
{
    private readonly IQueryHandler<ListAvailabilitySeriesQuery, IReadOnlyList<AvailabilitySeriesDto>> _handler =
        Substitute.For<IQueryHandler<ListAvailabilitySeriesQuery, IReadOnlyList<AvailabilitySeriesDto>>>();

    [Fact]
    public async Task List_mapea_cada_serie_y_responde_200()
    {
        using var cancellation = new CancellationTokenSource();
        IReadOnlyList<AvailabilitySeriesDto> series =
        [
            new(1, [1, 3, 5], new TimeOnly(8, 0), new TimeOnly(14, 0), new DateOnly(2027, 1, 4), null, true),
            new(2, [7], new TimeOnly(9, 0), new TimeOnly(15, 0), new DateOnly(2027, 2, 1), new DateOnly(2027, 3, 1), false)
        ];
        _handler.HandleAsync(Arg.Any<ListAvailabilitySeriesQuery>(), cancellation.Token)
            .Returns(Result<IReadOnlyList<AvailabilitySeriesDto>>.Success(series));

        var result = await new AvailabilitySeriesController().List(_handler, cancellation.Token);

        var response = result.ShouldBeOfType<OkObjectResult>().Value.ShouldBeOfType<AvailabilitySeriesListResponse>();
        response.Items.Count.ShouldBe(2);
        for (var index = 0; index < series.Count; index++)
        {
            var item = response.Items[index];
            item.Id.ShouldBe(series[index].Id);
            item.DaysOfWeek.SequenceEqual(series[index].DaysOfWeek).ShouldBeTrue();
            item.StartTime.ShouldBe(series[index].StartTime);
            item.EndTime.ShouldBe(series[index].EndTime);
            item.StartDate.ShouldBe(series[index].StartDate);
            item.EndDate.ShouldBe(series[index].EndDate);
            item.IsActive.ShouldBe(series[index].IsActive);
        }

        await _handler.Received(1).HandleAsync(Arg.Any<ListAvailabilitySeriesQuery>(), cancellation.Token);
    }

    [Fact]
    public async Task List_utiliza_ErrorResult_si_el_medico_no_tiene_perfil()
    {
        _handler.HandleAsync(Arg.Any<ListAvailabilitySeriesQuery>(), Arg.Any<CancellationToken>())
            .Returns(Result<IReadOnlyList<AvailabilitySeriesDto>>.Failure(DoctorErrors.NotFound));

        var result = await new AvailabilitySeriesController().List(_handler, CancellationToken.None);

        var response = result.ShouldBeOfType<ObjectResult>();
        response.StatusCode.ShouldBe(404);
        var problem = response.Value.ShouldBeOfType<ProblemDetails>();
        problem.Title.ShouldBe(DoctorErrors.NotFound.Description);
        problem.Extensions["code"].ShouldBe(DoctorErrors.NotFound.Code);
    }

    [Fact]
    public void List_es_un_GET_solo_para_medicos_sin_cache_ni_paso_pendiente()
    {
        var method = typeof(AvailabilitySeriesController).GetMethod(nameof(AvailabilitySeriesController.List))!;

        var verb = method.GetCustomAttributes<HttpMethodAttribute>().ShouldHaveSingleItem();
        verb.HttpMethods.ShouldBe(new[] { "GET" });
        verb.Template.ShouldBeNull();
        method.GetCustomAttributes<AuthorizeAttribute>().ShouldHaveSingleItem().Roles.ShouldBe(nameof(UserRole.Doctor));
        method.GetCustomAttributes<AllowAnonymousAttribute>().ShouldBeEmpty();
        method.GetCustomAttributes<AllowPendingStepAttribute>().ShouldBeEmpty();
        var cache = method.GetCustomAttributes<ResponseCacheAttribute>().ShouldHaveSingleItem();
        cache.NoStore.ShouldBeTrue();
        var responses = method.GetCustomAttributes<ProducesResponseTypeAttribute>().ToArray();
        responses.Select(value => value.StatusCode).ShouldBe(new[] { 200, 401, 403, 404 }, ignoreOrder: true);
        responses.Single(value => value.StatusCode == 200).Type.ShouldBe(typeof(AvailabilitySeriesListResponse));
    }
}
