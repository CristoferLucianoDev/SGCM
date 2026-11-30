using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.Scheduling;
using Shouldly;

namespace SGCM.Test.Integration.Scheduling;

/// <summary>
/// Lista de series del médico contra la API real y la base: solo las propias, activas e inactivas, en orden de fecha
/// de inicio y luego de id; sin sesión, con otro rol o con un paso pendiente se rechaza; y Swagger se genera.
/// </summary>
[Trait("Category", "Integration")]
public sealed class ListAvailabilitySeriesTests(PostgresFixture database) : AppointmentCancellationTestBase(database)
{
    private const string Url = "/api/doctors/me/availability-series";
    private const string PendingEmail = "pendiente@correo.com";
    private const int FirstOffsetDays = 5;
    private const int SecondOffsetDays = 2;
    private const int OtherDoctorOffsetDays = 3;

    private static readonly TimeOnly Eight = new(8, 0);
    private static readonly TimeOnly Two = new(14, 0);

    [Fact]
    public async Task El_medico_ve_solo_sus_series_activas_e_inactivas_por_fecha_de_inicio_y_luego_por_id()
    {
        var doctor = await SeedDoctorAsync();
        var other = await SeedDoctorAsync();
        var today = Today();
        var late = await CreateAsync(doctor, [1], today.AddDays(FirstOffsetDays), null);
        var early = await CreateAsync(doctor, [2, 4], today.AddDays(SecondOffsetDays), today.AddDays(60));
        var inactive = await CreateAsync(doctor, [3], today.AddDays(SecondOffsetDays), null);
        await CreateAsync(other, [1], today.AddDays(OtherDoctorOffsetDays), null);
        await DeactivateAsync(inactive);

        using var response = await doctor.Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var items = (await response.Content.ReadFromJsonAsync<AvailabilitySeriesListResponse>())!.Items;
        items.Select(item => item.Id).SequenceEqual([early, inactive, late]).ShouldBeTrue();
        AssertSeries(items[0], early, [2, 4], today.AddDays(SecondOffsetDays), today.AddDays(60), isActive: true);
        AssertSeries(items[1], inactive, [3], today.AddDays(SecondOffsetDays), null, isActive: false);
        AssertSeries(items[2], late, [1], today.AddDays(FirstOffsetDays), null, isActive: true);
    }

    [Fact]
    public async Task Un_medico_sin_series_recibe_una_lista_vacia()
    {
        var doctor = await SeedDoctorAsync();

        using var response = await doctor.Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await response.Content.ReadFromJsonAsync<AvailabilitySeriesListResponse>())!.Items.ShouldBeEmpty();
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

    [Fact]
    public async Task Swagger_se_genera_con_los_contratos_de_las_series_y_los_marcadores()
    {
        using var app = Factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, configuration) =>
            configuration.AddInMemoryCollection(new Dictionary<string, string?> { ["Swagger:Enabled"] = "true" })));
        using var client = app.CreateClient();

        using var response = await client.GetAsync("/swagger/v1/swagger.json");

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
    }

    private static void AssertSeries(
        AvailabilitySeriesResponse item, int id, int[] days, DateOnly startDate, DateOnly? endDate, bool isActive)
    {
        item.Id.ShouldBe(id);
        item.DaysOfWeek.SequenceEqual(days).ShouldBeTrue();
        item.StartTime.ShouldBe(Eight);
        item.EndTime.ShouldBe(Two);
        item.StartDate.ShouldBe(startDate);
        item.EndDate.ShouldBe(endDate);
        item.IsActive.ShouldBe(isActive);
    }

    private async Task<int> CreateAsync(DoctorSeed doctor, int[] days, DateOnly startDate, DateOnly? endDate)
    {
        using var response = await doctor.Client.PostAsJsonAsync(
            Url, new CreateAvailabilitySeriesRequest(days, Eight, Two, startDate, endDate));
        await response.ShouldHaveStatusAsync(HttpStatusCode.Created);

        return (await response.Content.ReadFromJsonAsync<CreateAvailabilitySeriesResponse>())!.Id;
    }

    private Task DeactivateAsync(int seriesId) =>
        WithContextAsync(context => context.Database.ExecuteSqlInterpolatedAsync(
            $"UPDATE scheduling.doctor_availability_series SET is_active = false WHERE id = {seriesId}"));
}
