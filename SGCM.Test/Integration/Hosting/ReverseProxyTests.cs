using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Shouldly;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;

namespace SGCM.Test.Integration.Hosting;

/// <summary>
/// Pruebas de que la app funciona detrás de un proxy inverso: chequeo de vida abierto y lectura
/// de la IP del cliente desde <c>X-Forwarded-For</c>.
/// </summary>
[Trait("Category", "Integration")]
public sealed class ReverseProxyTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string HealthUrl = "/health";
    private const string LoginUrl = "/api/auth/login";
    private const string ForwardedForHeader = "X-Forwarded-For";
    private const string Email = "paciente@correo.com";
    private const string Password = "Secreta123";
    private const string ClientIp = "203.0.113.7";
    private const string OtherClientIp = "203.0.113.8";
    private const string ForwardedProtoHeader = "X-Forwarded-Proto";
    private const string UnknownEmail = "desconocido@correo.com";
    private const int LowIpLimit = 2;

    // El limitador por IP usa el reloj real: una ventana de un día evita que se renueve a mitad de la prueba.
    private const int LongIpWindowSeconds = 24 * 60 * 60;
    private const string HttpsPort = "443";

    // IP que un cliente malicioso escribiría de más en el encabezado.
    private const string SpoofedIp = "198.51.100.9";

    [Fact]
    public async Task Health_sin_autenticacion_responde_200()
    {
        var response = await Client.GetAsync(HealthUrl);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Login_con_X_Forwarded_For_guarda_la_IP_del_encabezado_en_la_sesion()
    {
        await CreateConfirmedPatientAsync(Email, Password);

        var response = await LoginWithForwardedForAsync(ClientIp);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var session = (await FindUserAsync(Email))!.Sessions.ShouldHaveSingleItem();
        session.IpAddress.ShouldBe(ClientIp);
    }

    [Fact]
    public async Task Login_ignora_la_IP_que_el_cliente_escribio_de_mas_en_X_Forwarded_For()
    {
        await CreateConfirmedPatientAsync(Email, Password);

        // Con ForwardLimit = 1 solo cuenta el último valor, el que añadió el proxy.
        var response = await LoginWithForwardedForAsync($"{SpoofedIp}, {ClientIp}");

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var session = (await FindUserAsync(Email))!.Sessions.ShouldHaveSingleItem();
        session.IpAddress.ShouldBe(ClientIp);
    }

    [Fact]
    public async Task El_limite_por_IP_separa_los_cupos_de_IPs_distintas_y_comparte_el_de_la_misma_IP()
    {
        await using var factory = new SgcmApplicationFactory(
            Database.ConnectionString,
            new Dictionary<string, string?>
            {
                ["LoginLimits:MaxRequestsPerIp"] = LowIpLimit.ToString(CultureInfo.InvariantCulture),
                ["LoginLimits:IpWindowSeconds"] = LongIpWindowSeconds.ToString(CultureInfo.InvariantCulture)
            });
        using var client = factory.CreateClient();

        for (var attempt = 0; attempt < LowIpLimit; attempt++)
        {
            await (await LoginWithForwardedForAsync(ClientIp, client, UnknownEmail)).ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        }

        // La primera IP agotó su cupo; la segunda conserva el suyo completo.
        await (await LoginWithForwardedForAsync(ClientIp, client, UnknownEmail)).ShouldHaveStatusAsync(HttpStatusCode.TooManyRequests);
        for (var attempt = 0; attempt < LowIpLimit; attempt++)
        {
            await (await LoginWithForwardedForAsync(OtherClientIp, client, UnknownEmail)).ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        }

        await (await LoginWithForwardedForAsync(OtherClientIp, client, UnknownEmail)).ShouldHaveStatusAsync(HttpStatusCode.TooManyRequests);
    }

    [Fact]
    public async Task Con_X_Forwarded_Proto_https_no_hay_redireccion_a_HTTPS()
    {
        // Sin puerto HTTPS configurado UseHttpsRedirection no redirige nunca y la prueba no probaría nada.
        await using var factory = new SgcmApplicationFactory(
            Database.ConnectionString,
            new Dictionary<string, string?> { ["HTTPS_PORT"] = HttpsPort });
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var direct = await client.GetAsync(HealthUrl);

        using var forwarded = new HttpRequestMessage(HttpMethod.Get, HealthUrl);
        forwarded.Headers.Add(ForwardedProtoHeader, Uri.UriSchemeHttps);
        var behindProxy = await client.SendAsync(forwarded);

        direct.StatusCode.ShouldBe(HttpStatusCode.TemporaryRedirect);
        await behindProxy.ShouldHaveStatusAsync(HttpStatusCode.OK);
    }

    private async Task<HttpResponseMessage> LoginWithForwardedForAsync(string forwardedFor, HttpClient? client = null, string email = Email)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, LoginUrl)
        {
            Content = JsonContent.Create(new { email, password = Password })
        };
        request.Headers.UserAgent.ParseAdd(UserAgent);
        request.Headers.Add(ForwardedForHeader, forwardedFor);

        return await (client ?? Client).SendAsync(request);
    }
}
