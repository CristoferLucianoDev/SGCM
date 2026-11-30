using Microsoft.Extensions.Options;
using SGCM.Data.Application.Scheduling;
using SGCM.Data.Application.Scheduling.Queries.GetSchedulingRules;
using Shouldly;

namespace SGCM.Test.Unit.Application.Scheduling;

/// <summary>Pruebas de <see cref="GetSchedulingRulesQueryHandler"/>.</summary>
public sealed class GetSchedulingRulesQueryHandlerTests
{
    private static SchedulingOptions NewOptions() => new()
    {
        AppointmentDurationHours = 2,
        MinimumBlockDurationHours = 6,
        MinimumBookingLeadDays = 4,
        BookingHorizonDays = 90,
        PatientCancellationDeadlineHours = 24,
        PatientRescheduleDeadlineHours = 48
    };

    private static GetSchedulingRulesQueryHandler Handler(SchedulingOptions options) => new(Options.Create(options));

    [Fact]
    public async Task Devuelve_las_reglas_de_la_configuracion()
    {
        var result = await Handler(NewOptions()).HandleAsync(new GetSchedulingRulesQuery(), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBe(new SchedulingRulesDto(2, 6, 4, 90, 24, 48));
    }

    [Fact]
    public async Task No_guarda_estado_y_refleja_la_configuracion_vigente()
    {
        var options = NewOptions();
        var handler = Handler(options);
        var before = await handler.HandleAsync(new GetSchedulingRulesQuery(), CancellationToken.None);
        options.BookingHorizonDays = 60;
        var after = await handler.HandleAsync(new GetSchedulingRulesQuery(), CancellationToken.None);

        before.Value.BookingHorizonDays.ShouldBe(90);
        after.Value.BookingHorizonDays.ShouldBe(60);
    }

    [Fact]
    public async Task Una_cancelacion_pedida_lanza_OperationCanceledException()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();

        await Should.ThrowAsync<OperationCanceledException>(() =>
            Handler(NewOptions()).HandleAsync(new GetSchedulingRulesQuery(), cancellation.Token));
    }
}
