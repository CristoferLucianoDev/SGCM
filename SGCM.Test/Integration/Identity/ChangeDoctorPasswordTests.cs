using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Specialties;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Mothers;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.Identity;
using Shouldly;

namespace SGCM.Test.Integration.Identity;

/// <summary>
/// POST /api/auth/change-password con un médico: el caso de uso no depende del rol.
/// </summary>
[Trait("Category", "Integration")]
public sealed class ChangeDoctorPasswordTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string ChangePasswordUrl = "/api/auth/change-password";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string Email = "medico@correo.com";
    private const string CurrentPassword = "Secreta123";
    private const string NewPassword = "NuevaClave456";

    [Fact]
    public async Task El_medico_cambia_su_contraseña_conserva_la_sesion_actual_y_se_revocan_las_demas()
    {
        var (current, other) = await LoginDoctorInTwoDevicesAsync();
        Authorize(current.AccessToken);

        using var response = await ChangePasswordAsync(CurrentPassword, NewPassword);

        await response.ShouldHaveStatusAsync(HttpStatusCode.NoContent);
        using (var otherRefresh = await RefreshAsync(other.RefreshToken))
            await otherRefresh.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        using (var currentRefresh = await RefreshAsync(current.RefreshToken))
            await currentRefresh.ShouldHaveStatusAsync(HttpStatusCode.OK);
        using (var oldLogin = await LoginAsync(Email, CurrentPassword))
            await oldLogin.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        await LoginSuccessfullyAsync(Email, NewPassword);
    }

    [Fact]
    public async Task Una_contraseña_actual_incorrecta_responde_400_y_no_cambia_nada()
    {
        var (current, other) = await LoginDoctorInTwoDevicesAsync();
        Authorize(current.AccessToken);

        using var response = await ChangePasswordAsync("Equivocada1", NewPassword);

        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
        (await response.ReadErrorCodeAsync()).ShouldBe(UserErrors.CurrentPasswordIncorrect.Code);
        using (var otherRefresh = await RefreshAsync(other.RefreshToken))
            await otherRefresh.ShouldHaveStatusAsync(HttpStatusCode.OK);
        await LoginSuccessfullyAsync(Email, CurrentPassword);
    }

    [Fact]
    public async Task Un_medico_con_la_contraseña_temporal_pendiente_recibe_403()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await SaveUserAsync(UserRole.Doctor, Email, CurrentPassword, mustChangePassword: true);
        var login = await LoginSuccessfullyAsync(Email, CurrentPassword);
        login.PendingStep.ShouldBe(PendingStepClaimValues.ChangeTemporaryPassword);
        Authorize(login.AccessToken);

        using var response = await ChangePasswordAsync(CurrentPassword, NewPassword);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
        await LoginSuccessfullyAsync(Email, CurrentPassword);
    }

    // Médico con perfil completo y dos sesiones activas: la actual y la de otro dispositivo.
    // Los access tokens vencen según el reloj real, así que la app emite con la hora actual.
    private async Task<(LoginResponse Current, LoginResponse Other)> LoginDoctorInTwoDevicesAsync()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await SaveUserAsync(UserRole.Doctor, Email, CurrentPassword, mustChangePassword: false);
        await InsertDoctorProfileAsync();

        var other = await LoginSuccessfullyAsync(Email, CurrentPassword);
        var current = await LoginSuccessfullyAsync(Email, CurrentPassword);
        current.PendingStep.ShouldBeNull();

        return (current, other);
    }

    private async Task InsertDoctorProfileAsync()
    {
        var user = (await FindUserAsync(Email))!;
        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var place = await db.Database.SqlQuery<Place>(
            $"SELECT province_id, id AS municipality_id FROM people.municipality ORDER BY id LIMIT 1").SingleAsync();
        var specialty = Specialty.Create("Medicina interna 302", "Especialidad del médico.").Value;
        db.Specialties.Add(specialty);
        await db.SaveChangesAsync();
        db.Doctors.Add(DoctorMother.Create([specialty.Id], userId: user.Id,
            provinceId: place.ProvinceId, municipalityId: place.MunicipalityId).Value);
        await db.SaveChangesAsync();
    }

    private sealed record Place(int ProvinceId, int MunicipalityId);

    private void Authorize(string? accessToken) =>
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

    private Task<HttpResponseMessage> ChangePasswordAsync(string currentPassword, string newPassword) =>
        Client.PostAsJsonAsync(ChangePasswordUrl, new ChangePasswordRequest(currentPassword, newPassword));

    private Task<HttpResponseMessage> RefreshAsync(string? refreshToken) =>
        Client.PostAsJsonAsync(RefreshUrl, new RefreshSessionRequest(refreshToken!));
}
