using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;
using SGCM.Test.Integration.Scheduling;
using SGCM.Web.Contracts.Messaging;
using Shouldly;

namespace SGCM.Test.Integration.Messaging;

/// <summary>
/// Marcadores de plantilla contra la API real: coinciden con los del dominio, sin caché, y solo para médicos
/// sin paso pendiente.
/// </summary>
[Trait("Category", "Integration")]
public sealed class ReminderPlaceholdersTests(PostgresFixture database) : AppointmentCancellationTestBase(database)
{
    private const string Url = "/api/doctors/me/reminder-templates/placeholders";
    private const string PendingEmail = "pendiente@correo.com";

    [Fact]
    public async Task Los_marcadores_coinciden_con_los_del_dominio_en_su_orden()
    {
        var doctor = await SeedDoctorAsync();

        using var response = await doctor.Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var items = (await response.Content.ReadFromJsonAsync<ReminderPlaceholderListResponse>())!.Items;
        items.Count.ShouldBe(TemplatePlaceholders.ReminderPlaceholders.Count);
        for (var index = 0; index < items.Count; index++)
        {
            items[index].Placeholder.ShouldBe(TemplatePlaceholders.ReminderPlaceholders[index].Token);
            items[index].Description.ShouldBe(TemplatePlaceholders.ReminderPlaceholders[index].Description);
        }
    }

    [Fact]
    public async Task La_respuesta_no_se_guarda_en_ninguna_cache()
    {
        var doctor = await SeedDoctorAsync();

        using var response = await doctor.Client.GetAsync(Url);

        response.Headers.CacheControl.ShouldNotBeNull().NoStore.ShouldBeTrue();
    }

    [Fact]
    public async Task Sin_sesion_responde_401()
    {
        using var response = await Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData(UserRole.Patient)]
    [InlineData(UserRole.Administrator)]
    public async Task Otros_roles_responden_403(UserRole role)
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        var token = Factory.Services.GetRequiredService<ITokenService>().CreateAccessToken(1, role, 1, null);
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Value);

        using var response = await Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Un_medico_con_la_contrasena_temporal_pendiente_recibe_403()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await SaveUserAsync(UserRole.Doctor, PendingEmail, Password, mustChangePassword: true);
        var login = await LoginSuccessfullyAsync(PendingEmail, Password);
        login.PendingStep.ShouldBe(PendingStepClaimValues.ChangeTemporaryPassword);
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.AccessToken);

        using var response = await Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
    }
}
