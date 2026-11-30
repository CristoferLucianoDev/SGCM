using SGCM.Data.Application.Messaging.Queries.ListReminderPlaceholders;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Messaging.ReminderTemplates;
using Shouldly;

namespace SGCM.Test.Unit.Application.Messaging;

/// <summary>Pruebas de <see cref="ListReminderPlaceholdersQueryHandler"/>.</summary>
public sealed class ListReminderPlaceholdersQueryHandlerTests
{
    [Fact]
    public async Task Devuelve_los_marcadores_del_dominio_con_llaves_y_en_su_orden()
    {
        var result = await new ListReminderPlaceholdersQueryHandler()
            .HandleAsync(new ListReminderPlaceholdersQuery(), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.Select(item => item.Placeholder).SequenceEqual(
            ["{PatientName}", "{DoctorName}", "{AppointmentDate}", "{StartTime}", "{SpecialtyName}"]).ShouldBeTrue();
    }

    [Fact]
    public async Task Cada_marcador_conserva_la_descripcion_que_declara_el_dominio()
    {
        var result = await new ListReminderPlaceholdersQueryHandler()
            .HandleAsync(new ListReminderPlaceholdersQuery(), CancellationToken.None);

        result.Value.Count.ShouldBe(TemplatePlaceholders.ReminderPlaceholders.Count);
        for (var index = 0; index < result.Value.Count; index++)
        {
            var domain = TemplatePlaceholders.ReminderPlaceholders[index];
            result.Value[index].Placeholder.ShouldBe(domain.Token);
            result.Value[index].Description.ShouldBe(domain.Description);
            result.Value[index].Description.ShouldNotBeNullOrWhiteSpace();
        }
    }

    [Fact]
    public async Task Los_marcadores_coinciden_con_las_variables_que_acepta_la_plantilla()
    {
        var result = await new ListReminderPlaceholdersQueryHandler()
            .HandleAsync(new ListReminderPlaceholdersQuery(), CancellationToken.None);

        result.Value.Select(item => item.Placeholder.Trim('{', '}'))
            .SequenceEqual(ReminderTemplate.AllowedVariables).ShouldBeTrue();
    }

    [Fact]
    public async Task Una_cancelacion_pedida_lanza_OperationCanceledException()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();

        await Should.ThrowAsync<OperationCanceledException>(() =>
            new ListReminderPlaceholdersQueryHandler().HandleAsync(new ListReminderPlaceholdersQuery(), cancellation.Token));
    }
}
