using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Patients;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Mothers;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.People;
using Shouldly;

namespace SGCM.Test.Integration.People;

[Trait("Category", "Integration")]
public sealed class GetMyPatientProfileTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string Url = "/api/patients/me";
    private const string ProfileUrl = "/api/patients/profile";
    private const string Email = "paciente@correo.com";
    private const string OtherEmail = "otro@correo.com";
    private const string Password = "Secreta123";
    private const string ProviderName = "ARS Humano";

    [Fact]
    public async Task El_paciente_recibe_su_perfil_completo_con_el_proveedor_de_seguros()
    {
        var providerId = await InsertInsuranceProviderAsync(ProviderName);
        await CreatePatientWithProfileAsync(Email, CompletePatientProfileRequestMother.WithAllData(providerId));

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var profile = (await response.Content.ReadFromJsonAsync<MyPatientProfileResponse>()).ShouldNotBeNull();
        profile.Email.ShouldBe(Email);
        profile.FirstName.ShouldBe(PatientMother.DefaultFirstName);
        profile.LastName.ShouldBe(PatientMother.DefaultLastName);
        profile.BirthDate.ShouldBe(PatientMother.DefaultBirthDate);
        profile.PhoneNumber.ShouldBe(PatientMother.DefaultPhoneNumber);
        profile.Address.ShouldBe(PatientMother.DefaultAddress);
        profile.EmergencyContactName.ShouldBe(PatientMother.DefaultEmergencyContactName);
        profile.EmergencyContactPhone.ShouldBe(PatientMother.DefaultEmergencyContactPhone);
        profile.InsuranceProvider.ShouldBe(new MyPatientProfileResponse.MyPatientProfileInsuranceProvider(providerId, ProviderName));
        profile.PolicyNumber.ShouldBe(PatientMother.DefaultPolicyNumber);
    }

    [Fact]
    public async Task Sin_datos_opcionales_el_seguro_y_los_contactos_vienen_en_null()
    {
        await CreatePatientWithProfileAsync(Email, CompletePatientProfileRequestMother.WithRequiredData());

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var profile = (await response.Content.ReadFromJsonAsync<MyPatientProfileResponse>()).ShouldNotBeNull();
        profile.Address.ShouldBeNull();
        profile.EmergencyContactName.ShouldBeNull();
        profile.EmergencyContactPhone.ShouldBeNull();
        profile.InsuranceProvider.ShouldBeNull();
        profile.PolicyNumber.ShouldBeNull();
    }

    [Fact]
    public async Task La_respuesta_prohibe_guardarse_en_cache_porque_lleva_datos_personales()
    {
        await CreatePatientWithProfileAsync(Email, CompletePatientProfileRequestMother.WithRequiredData());

        using var response = await GetAsync(Url);

        response.Headers.CacheControl.ShouldNotBeNull().NoStore.ShouldBeTrue();
    }

    [Fact]
    public async Task Cada_paciente_recibe_solo_su_propio_perfil()
    {
        await CreatePatientWithProfileAsync(Email, CompletePatientProfileRequestMother.WithRequiredData());
        var otherRequest = CompletePatientProfileRequestMother.WithRequiredData() with { FirstName = "Carla" };
        await CreatePatientWithProfileAsync(OtherEmail, otherRequest);

        using var response = await GetAsync(Url);

        var profile = (await response.Content.ReadFromJsonAsync<MyPatientProfileResponse>()).ShouldNotBeNull();
        profile.Email.ShouldBe(OtherEmail);
        profile.FirstName.ShouldBe("Carla");
    }

    [Fact]
    public async Task Un_paciente_sin_perfil_responde_404()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await CreateConfirmedPatientAsync(Email, Password);
        var user = await FindUserAsync(Email);
        // Token sin paso pendiente para llegar al handler, aunque la cuenta no tenga perfil.
        var token = Factory.Services.GetRequiredService<ITokenService>()
            .CreateAccessToken(user!.Id, UserRole.Patient, 1, null);
        Authorize(token.Value);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.NotFound);
        (await response.ReadErrorCodeAsync()).ShouldBe(PatientErrors.ProfileNotFound.Code);
    }

    [Theory]
    [InlineData(UserRole.Doctor)]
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
    public async Task Sin_token_responde_401()
    {
        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Un_paciente_con_el_perfil_pendiente_recibe_403()
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await CreateConfirmedPatientAsync(Email, Password);
        var login = await LoginSuccessfullyAsync(Email, Password);
        login.PendingStep.ShouldBe(PendingStepClaimValues.PatientProfile);
        Authorize(login.AccessToken);

        using var response = await GetAsync(Url);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
    }

    // Registra al paciente, completa su perfil por la API y deja autorizado su cliente con la sesión nueva.
    private async Task CreatePatientWithProfileAsync(string email, CompletePatientProfileRequest request)
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await CreateConfirmedPatientAsync(email, Password);
        var login = await LoginSuccessfullyAsync(email, Password);
        Authorize(login.AccessToken);

        using var profile = await Client.PostAsJsonAsync(ProfileUrl, request);
        await profile.ShouldHaveStatusAsync(HttpStatusCode.OK);
        Authorize((await profile.ReadLoginAsync()).AccessToken);
    }

    private async Task<int> InsertInsuranceProviderAsync(string name)
    {
        using var scope = Factory.Services.CreateScope();
        return await TestDataSeeder.InsertInsuranceProviderAsync(
            scope.ServiceProvider.GetRequiredService<AppDbContext>(), name);
    }

    private void Authorize(string? accessToken) =>
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
}
