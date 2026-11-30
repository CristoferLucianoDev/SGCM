using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;
using SGCM.Data.Domain.People.Specialties;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Mothers;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.People;
using Shouldly;

namespace SGCM.Test.Integration.People;

[Trait("Category", "Integration")]
public sealed class GetMyDoctorProfileTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string Url = "/api/doctors/me/profile";
    private const string Email = "doctor@correo.com";
    private const string OtherEmail = "otro-doctor@correo.com";
    private const string Password = "Secreta123";
    private const string ActiveSpecialtyName = "Pediatría 301";
    private const string InactiveSpecialtyName = "Cardiología 301";

    private sealed record Location(int ProvinceId, string ProvinceName, int MunicipalityId, string MunicipalityName);

    private sealed record Catalog(Location Place, int ActiveSpecialtyId, int InactiveSpecialtyId);

    [Fact]
    public async Task El_medico_recibe_sus_datos_editables_con_provincia_municipio_y_especialidades()
    {
        var catalog = await SeedCatalogAsync();
        await SeedDoctorAsync(catalog, Email, "LIC-301-A");
        await LoginAndAuthorizeAsync(Email, Password);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var profile = (await response.Content.ReadFromJsonAsync<MyDoctorProfileResponse>()).ShouldNotBeNull();
        profile.Email.ShouldBe(Email);
        profile.FirstName.ShouldBe(DoctorMother.FirstName);
        profile.LastName.ShouldBe(DoctorMother.LastName);
        profile.LicenseNumber.ShouldBe("LIC-301-A");
        profile.PhoneNumber.ShouldNotBeNullOrEmpty();
        profile.Province.ShouldBe(new MyDoctorProfileResponse.MyDoctorProfileCatalogItem(catalog.Place.ProvinceId, catalog.Place.ProvinceName));
        profile.Municipality.ShouldBe(
            new MyDoctorProfileResponse.MyDoctorProfileCatalogItem(catalog.Place.MunicipalityId, catalog.Place.MunicipalityName));
        profile.AddressLine.ShouldBe(DoctorMother.AddressLine);
        profile.ConsultationFee.ShouldBe(DoctorMother.ConsultationFee);
        profile.YearsOfExperience.ShouldBe(DoctorMother.YearsOfExperience);
        profile.Biography.ShouldBe(DoctorMother.Biography);
    }

    [Fact]
    public async Task Las_especialidades_vienen_ordenadas_por_nombre_con_su_estado_en_el_catalogo()
    {
        var catalog = await SeedCatalogAsync();
        await SeedDoctorAsync(catalog, Email, "LIC-301-A");
        await LoginAndAuthorizeAsync(Email, Password);

        using var response = await GetAsync(Url);

        var profile = (await response.Content.ReadFromJsonAsync<MyDoctorProfileResponse>()).ShouldNotBeNull();
        profile.Specialties.ShouldBe([
            new MyDoctorProfileResponse.MyDoctorProfileSpecialty(catalog.InactiveSpecialtyId, InactiveSpecialtyName, false),
            new MyDoctorProfileResponse.MyDoctorProfileSpecialty(catalog.ActiveSpecialtyId, ActiveSpecialtyName, true)]);
    }

    [Fact]
    public async Task Un_medico_desactivado_sigue_viendo_su_perfil()
    {
        var catalog = await SeedCatalogAsync();
        var doctorId = await SeedDoctorAsync(catalog, Email, "LIC-301-A");
        await LoginAndAuthorizeAsync(Email, Password);
        await DeactivateDoctorAsync(doctorId);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
    }

    [Fact]
    public async Task La_respuesta_prohibe_guardarse_en_cache_porque_lleva_datos_personales()
    {
        var catalog = await SeedCatalogAsync();
        await SeedDoctorAsync(catalog, Email, "LIC-301-A");
        await LoginAndAuthorizeAsync(Email, Password);

        using var response = await GetAsync(Url);

        response.Headers.CacheControl.ShouldNotBeNull().NoStore.ShouldBeTrue();
    }

    [Fact]
    public async Task Cada_medico_recibe_solo_su_propio_perfil()
    {
        var catalog = await SeedCatalogAsync();
        await SeedDoctorAsync(catalog, Email, "LIC-301-A");
        await SeedDoctorAsync(catalog, OtherEmail, "LIC-301-B");
        await LoginAndAuthorizeAsync(OtherEmail, Password);

        using var response = await GetAsync(Url);

        var profile = (await response.Content.ReadFromJsonAsync<MyDoctorProfileResponse>()).ShouldNotBeNull();
        profile.Email.ShouldBe(OtherEmail);
        profile.LicenseNumber.ShouldBe("LIC-301-B");
    }

    [Fact]
    public async Task Un_medico_sin_perfil_responde_404()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await SaveUserAsync(UserRole.Doctor, Email, Password, mustChangePassword: false);
        var user = await FindUserAsync(Email);
        // Token sin paso pendiente para llegar al handler, aunque la cuenta no tenga perfil.
        var token = Factory.Services.GetRequiredService<ITokenService>()
            .CreateAccessToken(user!.Id, UserRole.Doctor, 1, null);
        Authorize(token.Value);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.NotFound);
        (await response.ReadErrorCodeAsync()).ShouldBe(DoctorErrors.NotFound.Code);
    }

    [Theory]
    [InlineData(UserRole.Patient)]
    [InlineData(UserRole.Administrator)]
    public async Task Otros_roles_responden_403(UserRole role)
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        var token = Factory.Services.GetRequiredService<ITokenService>().CreateAccessToken(1, role, 1, null);
        Authorize(token.Value);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Un_medico_con_la_contraseña_temporal_pendiente_recibe_403()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await SaveUserAsync(UserRole.Doctor, Email, Password, mustChangePassword: true);
        var login = await LoginSuccessfullyAsync(Email, Password);
        login.PendingStep.ShouldBe(PendingStepClaimValues.ChangeTemporaryPassword);
        Authorize(login.AccessToken);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Sin_token_responde_401()
    {
        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
    }

    private async Task<Catalog> SeedCatalogAsync()
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var place = await db.Database.SqlQuery<Location>($"""
            SELECT municipality.province_id, province.name AS province_name, municipality.id AS municipality_id,
                   municipality.name AS municipality_name
            FROM people.municipality municipality
            JOIN people.province province ON province.id = municipality.province_id
            ORDER BY municipality.id LIMIT 1
            """).SingleAsync();
        var active = Specialty.Create(ActiveSpecialtyName, "Especialidad activa.").Value;
        var inactive = Specialty.Create(InactiveSpecialtyName, "Especialidad desactivada.").Value;
        inactive.Deactivate().IsSuccess.ShouldBeTrue();
        db.Specialties.AddRange(active, inactive);
        await db.SaveChangesAsync();
        return new(place, active.Id, inactive.Id);
    }

    // Médico confirmado, sin cambio de contraseña pendiente y con las dos especialidades del catálogo.
    private async Task<int> SeedDoctorAsync(Catalog catalog, string email, string licenseNumber)
    {
        await SaveUserAsync(UserRole.Doctor, email, Password, mustChangePassword: false);
        var user = (await FindUserAsync(email))!;
        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var doctor = DoctorMother.Create([catalog.ActiveSpecialtyId, catalog.InactiveSpecialtyId], userId: user.Id,
            licenseNumber: licenseNumber, provinceId: catalog.Place.ProvinceId,
            municipalityId: catalog.Place.MunicipalityId).Value;
        db.Doctors.Add(doctor);
        await db.SaveChangesAsync();
        return doctor.Id;
    }

    private async Task DeactivateDoctorAsync(int doctorId)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE people.doctor SET is_active = false WHERE id = {doctorId}");
    }

    private void Authorize(string? accessToken) =>
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
}
