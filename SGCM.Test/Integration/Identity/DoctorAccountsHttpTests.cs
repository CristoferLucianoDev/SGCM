using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.Identity;
using Shouldly;

namespace SGCM.Test.Integration.Identity;

[Trait("Category", "Integration")]
public sealed class DoctorAccountsHttpTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string AutomaticUrl = "/api/doctor-accounts/automatic";
    private const string ManualUrl = "/api/doctor-accounts/manual";

    [Fact]
    public async Task Las_cuentas_automaticas_siguen_la_numeracion_y_el_medico_debe_cambiar_la_contrasena()
    {
        Authorize(UserRole.Administrator);

        var first = await CreateAutomaticAsync();
        var second = await CreateAutomaticAsync();

        first.Email.ShouldBe("medico1@sgcm.com.do");
        first.TemporaryPassword.ShouldBe("sgcm#0001");
        second.Email.ShouldBe("medico2@sgcm.com.do");
        second.TemporaryPassword.ShouldBe("sgcm#0002");

        var login = await LoginSuccessfullyAsync(first.Email, first.TemporaryPassword);
        login.PendingStep.ShouldBe("change_password");
        var stored = (await FindUserAsync(first.Email))!;
        stored.Role.ShouldBe(UserRole.Doctor);
        stored.IsEmailConfirmed.ShouldBeTrue();
        stored.MustChangePassword.ShouldBeTrue();
    }

    [Fact]
    public async Task La_numeracion_continua_despues_del_mayor_numero_existente()
    {
        await SaveUserAsync(UserRole.Doctor, "medico7@sgcm.com.do", "Contrasena-Larga-1", mustChangePassword: true);
        await SaveUserAsync(UserRole.Doctor, "medico3@sgcm.com.do", "Contrasena-Larga-1", mustChangePassword: true);
        await SaveUserAsync(UserRole.Doctor, "medico99@otro.com", "Contrasena-Larga-1", mustChangePassword: true);
        Authorize(UserRole.Administrator);

        var created = await CreateAutomaticAsync();

        created.Email.ShouldBe("medico8@sgcm.com.do");
        created.TemporaryPassword.ShouldBe("sgcm#0008");
    }

    [Fact]
    public async Task Las_altas_automaticas_simultaneas_reciben_numeros_distintos()
    {
        Authorize(UserRole.Administrator);

        var created = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => CreateAutomaticAsync()));

        created.Select(account => account.Email).Order().ShouldBe(
            Enumerable.Range(1, 6).Select(number => $"medico{number}@sgcm.com.do").Order());
    }

    [Fact]
    public async Task Con_el_mayor_numero_ya_usado_la_alta_automatica_responde_409_con_el_error_de_agotamiento()
    {
        await SaveUserAsync(UserRole.Doctor, "medico999999999@sgcm.com.do", "Contrasena-Larga-1", mustChangePassword: true);
        Authorize(UserRole.Administrator);

        using var response = await Client.PostAsync(AutomaticUrl, content: null);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Conflict);
        (await response.ReadErrorCodeAsync()).ShouldBe(UserErrors.AutomaticDoctorNumbersExhausted.Code);
        (await FindUserAsync("medico1000000000@sgcm.com.do")).ShouldBeNull();
    }

    [Fact]
    public async Task Una_alta_manual_con_correo_automatico_y_altas_automaticas_simultaneas_nunca_repiten_correo()
    {
        Authorize(UserRole.Administrator);

        var requests = Enumerable.Range(0, 4)
            .Select(_ => Client.PostAsync(AutomaticUrl, content: null))
            .Append(Client.PostAsJsonAsync(ManualUrl, new CreateDoctorAccountRequest("medico2@sgcm.com.do")))
            .ToArray();
        var responses = await Task.WhenAll(requests);

        try
        {
            foreach (var response in responses)
            {
                response.StatusCode.ShouldBeOneOf(HttpStatusCode.Created, HttpStatusCode.Conflict);
            }

            var created = new List<string>();
            foreach (var response in responses.Where(value => value.StatusCode == HttpStatusCode.Created))
            {
                created.Add((await response.Content.ReadFromJsonAsync<DoctorAccountResponse>())!.Email);
            }

            created.Distinct().Count().ShouldBe(created.Count);
            // Las cuatro automáticas siempre se crean; la manual solo si ningún número 2 la precedió.
            created.Count.ShouldBeGreaterThanOrEqualTo(4);
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    [Fact]
    public async Task La_alta_manual_usa_el_correo_indicado_y_devuelve_una_contrasena_generada()
    {
        Authorize(UserRole.Administrator);

        using var response = await Client.PostAsJsonAsync(ManualUrl, new CreateDoctorAccountRequest("  Ana.Perez@Clinica.com  "));

        await response.ShouldHaveStatusAsync(HttpStatusCode.Created);
        response.Headers.CacheControl!.NoStore.ShouldBeTrue();
        var created = (await response.Content.ReadFromJsonAsync<DoctorAccountResponse>())!;
        created.Email.ShouldBe("ana.perez@clinica.com");
        created.TemporaryPassword.Length.ShouldBe(12);
        (await LoginSuccessfullyAsync(created.Email, created.TemporaryPassword)).PendingStep.ShouldBe("change_password");
    }

    [Fact]
    public async Task La_alta_manual_con_un_correo_existente_responde_409()
    {
        await SaveUserAsync(UserRole.Doctor, "ana@clinica.com", "Contrasena-Larga-1", mustChangePassword: false);
        Authorize(UserRole.Administrator);

        using var response = await Client.PostAsJsonAsync(ManualUrl, new CreateDoctorAccountRequest("ANA@clinica.com"));

        await response.ShouldHaveStatusAsync(HttpStatusCode.Conflict);
        (await response.ReadErrorCodeAsync()).ShouldBe(UserErrors.EmailAlreadyInUse.Code);
    }

    [Theory]
    [InlineData("")]
    [InlineData("no-es-un-correo")]
    public async Task La_alta_manual_con_un_correo_invalido_responde_400(string email)
    {
        Authorize(UserRole.Administrator);

        using var response = await Client.PostAsJsonAsync(ManualUrl, new CreateDoctorAccountRequest(email));

        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData(AutomaticUrl)]
    [InlineData(ManualUrl)]
    public async Task Sin_sesion_responde_401_y_no_crea_nada(string url)
    {
        using var response = await Client.PostAsJsonAsync(url, new CreateDoctorAccountRequest("ana@clinica.com"));

        await response.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        (await FindUserAsync("ana@clinica.com")).ShouldBeNull();
        (await FindUserAsync("medico1@sgcm.com.do")).ShouldBeNull();
    }

    [Theory]
    [InlineData(UserRole.Patient, AutomaticUrl)]
    [InlineData(UserRole.Patient, ManualUrl)]
    [InlineData(UserRole.Doctor, AutomaticUrl)]
    [InlineData(UserRole.Doctor, ManualUrl)]
    public async Task Otros_roles_responden_403_y_no_crean_nada(UserRole role, string url)
    {
        Authorize(role);

        using var response = await Client.PostAsJsonAsync(url, new CreateDoctorAccountRequest("ana@clinica.com"));

        await response.ShouldHaveStatusAsync(HttpStatusCode.Forbidden);
        (await FindUserAsync("ana@clinica.com")).ShouldBeNull();
        (await FindUserAsync("medico1@sgcm.com.do")).ShouldBeNull();
    }

    private async Task<DoctorAccountResponse> CreateAutomaticAsync()
    {
        using var response = await Client.PostAsync(AutomaticUrl, content: null);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Created);
        response.Headers.CacheControl!.NoStore.ShouldBeTrue();
        return (await response.Content.ReadFromJsonAsync<DoctorAccountResponse>())!;
    }

    private void Authorize(UserRole role)
    {
        Clock.UtcNow = DateTimeOffset.UtcNow;
        var token = Factory.Services.GetRequiredService<ITokenService>().CreateAccessToken(1, role, 1, null);
        Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Value);
    }
}
