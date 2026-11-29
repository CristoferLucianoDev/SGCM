using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Net.Http.Headers;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Mothers;
using SGCM.Test.Common.Web;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Common;
using SGCM.Web.Contracts.Identity;
using Shouldly;

namespace SGCM.Test.Integration.Identity;

/// <summary>
/// Modo de sesión por cookie: el refresh token viaja en la cookie sgcm_refresh en lugar del cuerpo.
/// Lee el encabezado Set-Cookie de la respuesta, porque el contenedor de cookies del cliente de
/// prueba no reenvía cookies Secure por http.
/// </summary>
[Trait("Category", "Integration")]
public sealed class CookieSessionTests(PostgresFixture database) : ApiIntegrationTestBase(database)
{
    private const string LoginUrl = "/api/auth/login";
    private const string RefreshUrl = "/api/auth/refresh";
    private const string LogoutUrl = "/api/auth/logout";
    private const string PatientProfileUrl = "/api/patients/profile";
    private const string Email = "paciente@correo.com";
    private const string Password = "Secreta123";
    private const string UnknownCookieToken = "cookie-desconocida";
    private const string EmptyBody = "{}";
    private const string InvalidSessionModeCode = "Request.InvalidSessionMode";
    private const string UnknownSessionMode = "session";
    private const string RefreshTokenProperty = "refreshToken";

    private static readonly TimeSpan SecondPrecision = TimeSpan.FromSeconds(1);

    [Fact]
    public async Task Login_en_modo_cookie_omite_el_refresh_token_del_cuerpo_y_escribe_la_cookie()
    {
        await CreatePatientWithProfileAsync();

        using var response = await PostAsync(LoginUrl, JsonContent.Create(new { email = Email, password = Password }), CookieMode);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("accessToken").GetString().ShouldNotBeNullOrEmpty();
        HasRefreshToken(body).ShouldBeFalse();
        var cookie = ReadCookie(response);
        cookie.Name.Value.ShouldBe(RefreshTokenCookie.Name);
        cookie.Value.Value.ShouldNotBeNullOrEmpty();
        cookie.HttpOnly.ShouldBeTrue();
        cookie.Secure.ShouldBeTrue();
        cookie.SameSite.ShouldBe(Microsoft.Net.Http.Headers.SameSiteMode.Strict);
        cookie.Path.Value.ShouldBe(RefreshTokenCookie.Path);
        cookie.Expires.ShouldNotBeNull().ShouldBe(body.GetProperty("refreshTokenExpiresAt").GetDateTimeOffset(), SecondPrecision);
        (await FindSessionAsync(cookie.Value.Value!)).IsActiveAt(Clock.UtcNow).ShouldBeTrue();
    }

    [Fact]
    public async Task Refresh_en_modo_cookie_con_la_cookie_en_el_encabezado_la_rota()
    {
        var original = await LoginInCookieModeAsync();

        using var response = await PostAsync(RefreshUrl, EmptyContent(), CookieMode, original);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("accessToken").GetString().ShouldNotBeNullOrEmpty();
        HasRefreshToken(body).ShouldBeFalse();
        var renewed = ReadCookie(response).Value.Value;
        renewed.ShouldNotBeNullOrEmpty();
        renewed.ShouldNotBe(original);

        using var reused = await PostAsync(RefreshUrl, EmptyContent(), CookieMode, original);
        await reused.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        ShouldBeDeleted(ReadCookie(reused));
    }

    [Fact]
    public async Task Refresh_en_modo_cookie_con_cuerpo_vacio_y_sin_cookie_responde_400()
    {
        using var response = await PostAsync(RefreshUrl, EmptyContent(), CookieMode);

        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
        (await response.ReadErrorCodeAsync()).ShouldBe(UserErrors.RefreshTokenRequired.Code);
    }

    [Fact]
    public async Task Refresh_en_modo_cookie_sin_cuerpo_acepta_la_cookie()
    {
        var original = await LoginInCookieModeAsync();

        using var response = await PostAsync(RefreshUrl, content: null, CookieMode, original);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Refresh_en_modo_cookie_con_una_cookie_invalida_responde_401_y_la_borra()
    {
        using var response = await PostAsync(RefreshUrl, EmptyContent(), CookieMode, UnknownCookieToken);

        await response.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
        (await response.ReadErrorCodeAsync()).ShouldBe(UserErrors.SessionInvalid.Code);
        ShouldBeDeleted(ReadCookie(response));
    }

    [Fact]
    public async Task Logout_en_modo_cookie_con_cuerpo_vacio_borra_la_cookie_y_cierra_la_sesion()
    {
        var token = await LoginInCookieModeAsync();

        using var response = await PostAsync(LogoutUrl, EmptyContent(), CookieMode, token);

        await response.ShouldHaveStatusAsync(HttpStatusCode.NoContent);
        ShouldBeDeleted(ReadCookie(response));
        (await FindSessionAsync(token)).RevocationReason.ShouldBe(SessionRevocationReason.Logout);
        using var refresh = await PostAsync(RefreshUrl, JsonContent.Create(new RefreshSessionRequest(token)));
        await refresh.ShouldHaveStatusAsync(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Logout_en_modo_cookie_borra_la_cookie_aunque_la_sesion_ya_no_exista()
    {
        using var response = await PostAsync(LogoutUrl, EmptyContent(), CookieMode, UnknownCookieToken);

        await response.ShouldHaveStatusAsync(HttpStatusCode.NoContent);
        ShouldBeDeleted(ReadCookie(response));
    }

    [Fact]
    public async Task Completar_el_perfil_del_paciente_en_modo_cookie_escribe_la_cookie()
    {
        // La fecha de nacimiento del ejemplo se valida contra la fecha del reloj.
        Clock.UtcNow = DateTimeOffset.UtcNow;
        await CreateConfirmedPatientAsync(Email, Password);
        using var login = await PostAsync(LoginUrl, JsonContent.Create(new { email = Email, password = Password }), CookieMode);
        var accessToken = (await login.ReadLoginAsync()).AccessToken;
        using var request = new HttpRequestMessage(HttpMethod.Post, PatientProfileUrl)
        {
            Content = JsonContent.Create(CompletePatientProfileRequestMother.WithRequiredData())
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        request.Headers.Add(SessionModeHeader.Name, CookieMode);

        using var response = await Client.SendAsync(request);

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        HasRefreshToken(await response.Content.ReadFromJsonAsync<JsonElement>()).ShouldBeFalse();
        ReadCookie(response).Value.Value.ShouldNotBeNullOrEmpty();
    }

    [Fact]
    public async Task Sin_el_encabezado_login_y_refresh_devuelven_el_refresh_token_en_el_cuerpo_y_no_escriben_cookie()
    {
        await CreatePatientWithProfileAsync();

        using var login = await PostAsync(LoginUrl, JsonContent.Create(new { email = Email, password = Password }));

        await login.ShouldHaveStatusAsync(HttpStatusCode.OK);
        var refreshToken = (await login.ReadLoginAsync()).RefreshToken.ShouldNotBeNull();
        login.Headers.Contains(HeaderNames.SetCookie).ShouldBeFalse();
        using var refresh = await PostAsync(RefreshUrl, JsonContent.Create(new RefreshSessionRequest(refreshToken)));
        await refresh.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await refresh.Content.ReadFromJsonAsync<RefreshSessionResponse>())!.RefreshToken.ShouldNotBeNullOrEmpty();
        refresh.Headers.Contains(HeaderNames.SetCookie).ShouldBeFalse();
    }

    [Fact]
    public async Task Un_modo_de_sesion_desconocido_responde_400()
    {
        using var response = await PostAsync(LoginUrl, JsonContent.Create(new { email = Email, password = Password }), UnknownSessionMode);

        await response.ShouldHaveStatusAsync(HttpStatusCode.BadRequest);
        (await response.ReadErrorCodeAsync()).ShouldBe(InvalidSessionModeCode);
    }

    private const string CookieMode = SessionModeHeader.Cookie;

    private static StringContent EmptyContent() => new(EmptyBody, System.Text.Encoding.UTF8, "application/json");

    private static bool HasRefreshToken(JsonElement body) =>
        body.TryGetProperty(RefreshTokenProperty, out var value) && value.ValueKind != JsonValueKind.Null;

    private async Task CreatePatientWithProfileAsync()
    {
        await CreateConfirmedPatientAsync(Email, Password);
        await Factory.InsertPatientProfileAsync(Email);
    }

    // Inicia sesión en modo cookie y devuelve el valor de la cookie emitida.
    private async Task<string> LoginInCookieModeAsync()
    {
        await CreatePatientWithProfileAsync();
        using var response = await PostAsync(LoginUrl, JsonContent.Create(new { email = Email, password = Password }), CookieMode);
        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);

        return ReadCookie(response).Value.Value!;
    }

    private Task<HttpResponseMessage> PostAsync(string url, HttpContent? content, string? sessionMode = null, string? cookie = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = content };
        request.Headers.UserAgent.ParseAdd(UserAgent);
        if (sessionMode is not null) request.Headers.Add(SessionModeHeader.Name, sessionMode);
        if (cookie is not null) request.Headers.Add(HeaderNames.Cookie, $"{RefreshTokenCookie.Name}={cookie}");

        return Client.SendAsync(request);
    }

    private static SetCookieHeaderValue ReadCookie(HttpResponseMessage response)
    {
        response.Headers.TryGetValues(HeaderNames.SetCookie, out var values).ShouldBeTrue("La respuesta no trae Set-Cookie.");

        return SetCookieHeaderValue.Parse(values!.ShouldHaveSingleItem());
    }

    // El navegador solo elimina la cookie si el Path, el Secure y el SameSite coinciden con los de la guardada.
    private void ShouldBeDeleted(SetCookieHeaderValue cookie)
    {
        cookie.Name.Value.ShouldBe(RefreshTokenCookie.Name);
        cookie.Value.Value.ShouldBeNullOrEmpty();
        cookie.Expires.ShouldNotBeNull().ShouldBeLessThan(Clock.UtcNow);
        cookie.HttpOnly.ShouldBeTrue();
        cookie.Secure.ShouldBeTrue();
        cookie.SameSite.ShouldBe(Microsoft.Net.Http.Headers.SameSiteMode.Strict);
        cookie.Path.Value.ShouldBe(RefreshTokenCookie.Path);
    }

    private Task<UserSession> FindSessionAsync(string refreshToken) => Factory.FindSessionAsync(Email, refreshToken);
}
