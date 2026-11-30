using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using NSubstitute;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Messaging.Queries.ListReminderPlaceholders;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Web.Api.Controllers.Messaging;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Messaging;
using Shouldly;

namespace SGCM.Test.Unit.Web;

/// <summary>Pruebas de la acción de marcadores de <see cref="DoctorReminderTemplatesController"/>.</summary>
public sealed class ReminderPlaceholdersControllerTests
{
    [Fact]
    public async Task ListPlaceholders_mapea_los_marcadores_en_orden_y_responde_200()
    {
        using var cancellation = new CancellationTokenSource();
        var handler = Substitute.For<IQueryHandler<ListReminderPlaceholdersQuery, IReadOnlyList<ReminderPlaceholderDto>>>();
        IReadOnlyList<ReminderPlaceholderDto> items =
        [
            new("{PatientName}", "Nombre del paciente."),
            new("{StartTime}", "Hora de la cita.")
        ];
        handler.HandleAsync(Arg.Any<ListReminderPlaceholdersQuery>(), cancellation.Token)
            .Returns(Result<IReadOnlyList<ReminderPlaceholderDto>>.Success(items));

        var result = await new DoctorReminderTemplatesController().ListPlaceholders(handler, cancellation.Token);

        var response = result.ShouldBeOfType<OkObjectResult>().Value.ShouldBeOfType<ReminderPlaceholderListResponse>();
        response.Items.Count.ShouldBe(2);
        for (var index = 0; index < items.Count; index++)
        {
            response.Items[index].Placeholder.ShouldBe(items[index].Placeholder);
            response.Items[index].Description.ShouldBe(items[index].Description);
        }

        await handler.Received(1).HandleAsync(Arg.Any<ListReminderPlaceholdersQuery>(), cancellation.Token);
    }

    [Fact]
    public void ListPlaceholders_es_un_GET_solo_para_medicos_sin_cache_ni_paso_pendiente()
    {
        var method = typeof(DoctorReminderTemplatesController).GetMethod(nameof(DoctorReminderTemplatesController.ListPlaceholders))!;

        var verb = method.GetCustomAttributes<HttpMethodAttribute>().ShouldHaveSingleItem();
        verb.HttpMethods.ShouldBe(new[] { "GET" });
        verb.Template.ShouldBe("placeholders");
        method.GetCustomAttributes<AuthorizeAttribute>().ShouldHaveSingleItem().Roles.ShouldBe(nameof(UserRole.Doctor));
        method.GetCustomAttributes<AllowPendingStepAttribute>().ShouldBeEmpty();
        method.GetCustomAttributes<ResponseCacheAttribute>().ShouldHaveSingleItem().NoStore.ShouldBeTrue();
        var responses = method.GetCustomAttributes<ProducesResponseTypeAttribute>().ToArray();
        responses.Select(value => value.StatusCode).ShouldBe(new[] { 200, 401, 403 }, ignoreOrder: true);
        responses.Single(value => value.StatusCode == 200).Type.ShouldBe(typeof(ReminderPlaceholderListResponse));
    }
}
