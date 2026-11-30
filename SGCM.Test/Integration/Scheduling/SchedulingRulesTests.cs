using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SGCM.Data.Application.Scheduling;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.Scheduling;
using Shouldly;

namespace SGCM.Test.Integration.Scheduling;

/// <summary>Reglas públicas de la agenda contra la API real: sin sesión, iguales a la configuración y con Swagger.</summary>
[Trait("Category", "Integration")]
public sealed class SchedulingRulesTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string Url = "/api/scheduling/rules";

    [Fact]
    public async Task Sin_sesion_responde_200_con_los_valores_de_la_configuracion()
    {
        var options = Factory.Services.GetRequiredService<IOptions<SchedulingOptions>>().Value;

        using var response = await Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var rules = (await response.Content.ReadFromJsonAsync<SchedulingRulesResponse>()).ShouldNotBeNull();
        rules.ShouldBe(new SchedulingRulesResponse(
            options.AppointmentDurationHours, options.MinimumBlockDurationHours, options.MinimumBookingLeadDays,
            options.BookingHorizonDays, options.PatientCancellationDeadlineHours, options.PatientRescheduleDeadlineHours));
    }

    [Fact]
    public async Task La_respuesta_se_puede_guardar_en_una_cache_publica_por_unos_minutos()
    {
        using var response = await Client.GetAsync(Url);

        var cache = response.Headers.CacheControl.ShouldNotBeNull();
        cache.Public.ShouldBeTrue();
        cache.MaxAge.ShouldBe(TimeSpan.FromMinutes(5));
    }

    [Fact]
    public async Task Swagger_se_genera_con_el_contrato_de_las_reglas()
    {
        using var app = Factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, configuration) =>
            configuration.AddInMemoryCollection(new Dictionary<string, string?> { ["Swagger:Enabled"] = "true" })));
        using var client = app.CreateClient();

        using var response = await client.GetAsync("/swagger/v1/swagger.json");

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
    }
}
