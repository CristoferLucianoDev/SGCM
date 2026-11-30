using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.Scheduling;
using Shouldly;

namespace SGCM.Test.Integration.Scheduling;

/// <summary>
/// GET /api/doctors/available-slots: horarios libres de una especialidad cuando el paciente no elige médico.
/// </summary>
[Trait("Category", "Integration")]
public sealed class GetAvailableSlotsBySpecialtyTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string Url = "/api/doctors/available-slots";
    private const string Password = "Secreta123";
    private const int DaysAhead = 10;

    private static readonly TimeZoneInfo SantoDomingo = TimeZoneInfo.FindSystemTimeZoneById("America/Santo_Domingo");

    [Fact]
    public async Task Devuelve_la_union_de_los_horarios_libres_de_los_medicos_de_la_especialidad()
    {
        var specialtyId = await InsertSpecialtyAsync();
        var otherSpecialtyId = await InsertSpecialtyAsync();
        var first = await SeedDoctorAsync(specialtyId);
        var second = await SeedDoctorAsync(specialtyId);
        var outsider = await SeedDoctorAsync(otherSpecialtyId);
        // Primero se inicia sesión: eso fija el reloj falso en la hora actual, de la que depende la ventana de reservas.
        await LoginPatientAsync();
        var day = Today().AddDays(DaysAhead);
        await InsertBlockAsync(first, day, 8, 12);
        await InsertBlockAsync(second, day, 10, 14);
        await InsertBlockAsync(outsider, day, 15, 17);

        using var response = await Client.GetAsync($"{Url}?specialtyId={specialtyId}");

        var slots = await ReadSlotsAsync(response);
        // El horario de las 10 lo tienen libre los dos médicos y se ofrece una sola vez.
        slots.Select(slot => slot.StartsAt).ShouldBe(Starts(day, 8, 9, 10, 11, 12));
        slots.ShouldAllBe(slot => slot.StartsAt.Offset == TimeSpan.Zero && slot.EndsAt.Offset == TimeSpan.Zero);
    }

    [Fact]
    public async Task Una_especialidad_sin_horarios_responde_200_con_una_lista_vacia()
    {
        var specialtyId = await InsertSpecialtyAsync();
        await SeedDoctorAsync(specialtyId);
        await LoginPatientAsync();

        using var response = await Client.GetAsync($"{Url}?specialtyId={specialtyId}");

        (await ReadSlotsAsync(response)).ShouldBeEmpty();
    }

    [Fact]
    public async Task El_filtro_de_provincia_deja_fuera_a_los_medicos_de_otra_provincia()
    {
        var specialtyId = await InsertSpecialtyAsync();
        var doctor = await SeedDoctorAsync(specialtyId);
        await LoginPatientAsync();
        var day = Today().AddDays(DaysAhead);
        await InsertBlockAsync(doctor, day, 8, 12);
        var otherProvinceId = await ReadProvinceIdAsync(excludingDoctorId: doctor);

        using var response = await Client.GetAsync($"{Url}?specialtyId={specialtyId}&provinceId={otherProvinceId}");

        (await ReadSlotsAsync(response)).ShouldBeEmpty();
    }

    [Fact]
    public async Task Sin_specialtyId_responde_400()
    {
        await LoginPatientAsync();

        using var response = await Client.GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Un_specialtyId_no_positivo_responde_400_con_su_code()
    {
        await LoginPatientAsync();

        using var response = await Client.GetAsync($"{Url}?specialtyId=0");

        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
        (await response.ReadErrorCodeAsync()).ShouldBe("AvailableSlots.InvalidSpecialtyId");
    }

    [Fact]
    public async Task Sin_token_responde_401()
    {
        using var response = await Client.GetAsync($"{Url}?specialtyId=1");

        await response.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData(UserRole.Doctor)]
    [InlineData(UserRole.Administrator)]
    public async Task Otros_roles_responden_403(UserRole role)
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        var token = Factory.Services.GetRequiredService<ITokenService>().CreateAccessToken(1, role, 1, null);
        Authorize(token.Value);

        using var response = await Client.GetAsync($"{Url}?specialtyId=1");

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task La_ruta_no_choca_con_la_del_medico_ni_con_la_propia_y_swagger_sigue_respondiendo_200()
    {
        using var app = Factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, configuration) =>
            configuration.AddInMemoryCollection(new Dictionary<string, string?> { ["Swagger:Enabled"] = "true" })));
        using var client = app.CreateClient();

        using var response = await client.GetAsync("/swagger/v1/swagger.json");

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var paths = json.RootElement.GetProperty("paths");
        foreach (var path in new[]
                 {
                     "/api/doctors/available-slots", "/api/doctors/{doctorId}/available-slots",
                     "/api/doctors/me/available-slots"
                 })
        {
            paths.GetProperty(path).TryGetProperty("get", out _).ShouldBeTrue();
        }
    }

    private async Task<int> InsertSpecialtyAsync()
    {
        var id = 0;
        await WithContextAsync(async context => id = (await context.Database.SqlQuery<int>(
            $"""
            INSERT INTO people.specialty (name, description)
            VALUES ({$"Especialidad {Guid.NewGuid():N}"}, 'Descripción de prueba.')
            RETURNING id AS "Value"
            """).ToListAsync()).Single());

        return id;
    }

    // Médico activo con perfil completo, asociado a la especialidad.
    private async Task<int> SeedDoctorAsync(int specialtyId)
    {
        var email = $"medico-{Guid.NewGuid():N}@correo.com";
        await SaveUserAsync(UserRole.Doctor, email, Password, mustChangePassword: false);
        var user = (await FindUserAsync(email))!;
        var doctorId = 0;
        await WithContextAsync(async context =>
        {
            doctorId = await TestDataSeeder.InsertDoctorProfileAsync(context, user.Id);
            await TestDataSeeder.InsertDoctorSpecialtyAsync(context, doctorId, specialtyId);
        });

        return doctorId;
    }

    // Una provincia distinta de la del médico, para comprobar que el filtro excluye a los de otra provincia.
    private async Task<int> ReadProvinceIdAsync(int excludingDoctorId)
    {
        var id = 0;
        await WithContextAsync(async context => id = await context.Database.SqlQuery<int>(
            $"""
            SELECT id AS "Value" FROM people.province
            WHERE id <> (SELECT province_id FROM people.doctor WHERE id = {excludingDoctorId})
            ORDER BY id LIMIT 1
            """).SingleAsync());

        return id;
    }

    private async Task LoginPatientAsync()
    {
        var email = $"paciente-{Guid.NewGuid():N}@correo.com";
        await SaveUserAsync(UserRole.Patient, email, Password, mustChangePassword: false);
        var user = (await FindUserAsync(email))!;
        await WithContextAsync(context => TestDataSeeder.InsertProfileAsync(context, user));
        // Los tokens vencen según el reloj real, así que el reloj falso arranca en la hora actual al iniciar sesión.
        Clock.UtcNow = DateTimeOffset.UtcNow;
        var login = await LoginSuccessfullyAsync(email, Password);
        login.PendingStep.ShouldBeNull();
        Authorize(login.AccessToken);
    }

    private Task InsertBlockAsync(int doctorId, DateOnly day, int startHour, int endHour)
    {
        var startsAt = Utc(day, startHour);
        var endsAt = Utc(day, endHour);

        return WithContextAsync(context => context.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO scheduling.doctor_availability (doctor_id, series_id, starts_at, ends_at, is_available)
            VALUES ({doctorId}, NULL, {startsAt}, {endsAt}, true)
            """));
    }

    private static async Task<IReadOnlyList<AvailableSlotResponse>> ReadSlotsAsync(HttpResponseMessage response)
    {
        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);

        return (await response.Content.ReadFromJsonAsync<AvailableSlotsResponse>())!.Items;
    }

    // Hoy en Santo Domingo según el reloj falso de la aplicación.
    private DateOnly Today() => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(Clock.UtcNow, SantoDomingo).DateTime);

    private static IEnumerable<DateTimeOffset> Starts(DateOnly day, params int[] hours) =>
        hours.Select(hour => Utc(day, hour)).ToList();

    // Santo Domingo está en UTC-4 todo el año.
    private static DateTimeOffset Utc(DateOnly date, int hour) =>
        new DateTimeOffset(date.ToDateTime(new TimeOnly(hour, 0)), TimeSpan.FromHours(-4)).ToUniversalTime();

    private void Authorize(string? accessToken) =>
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

    private async Task WithContextAsync(Func<AppDbContext, Task> action)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }
}
