using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Primitives;
using Microsoft.Net.Http.Headers;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Test.Common.Mothers;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Common;
using Shouldly;

namespace SGCM.Test.Unit.Web;

/// <summary>
/// Pruebas de la lectura del modo de sesión y de la escritura, lectura y borrado de la cookie del refresh token.
/// </summary>
public sealed class RefreshTokenCookieTests
{
    private const string RefreshToken = "refresh-token";
    private static readonly DateTimeOffset RefreshTokenExpiresAt = UserMother.Now.AddDays(7);
    private static readonly TimeSpan SecondPrecision = TimeSpan.FromSeconds(1);

    private static readonly SessionTokens Tokens = new(
        new AccessToken("access-token", UserMother.Now.AddMinutes(15)),
        RefreshToken,
        RefreshTokenExpiresAt,
        null);

    [Fact]
    public void Contrato_externo_de_nombres_y_ruta()
    {
        // Literales deliberados: fijan el contrato externo aunque cambien sus constantes.
        SessionModeHeader.Name.ShouldBe("X-SGCM-Session");
        SessionModeHeader.Cookie.ShouldBe("cookie");
        RefreshTokenCookie.Name.ShouldBe("sgcm_refresh");
        RefreshTokenCookie.Path.ShouldBe("/api/auth");
    }

    [Fact]
    public void ReadMode_sin_encabezado_no_es_modo_cookie()
    {
        var mode = RefreshTokenCookie.ReadMode(new DefaultHttpContext().Request);

        mode.IsSuccess.ShouldBeTrue();
        mode.Value.ShouldBeFalse();
    }

    [Theory]
    [InlineData("cookie")]
    [InlineData("COOKIE")]
    [InlineData("Cookie")]
    [InlineData("  cookie  ")]
    public void ReadMode_con_el_valor_cookie_activa_el_modo(string header)
    {
        var mode = RefreshTokenCookie.ReadMode(RequestWith(new StringValues(header)));

        mode.IsSuccess.ShouldBeTrue();
        mode.Value.ShouldBeTrue();
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("session")]
    [InlineData("web")]
    [InlineData("cookies")]
    [InlineData("cookie,cookie")]
    public void ReadMode_con_un_valor_vacio_o_desconocido_devuelve_el_error(string header)
    {
        ShouldBeInvalid(RefreshTokenCookie.ReadMode(RequestWith(new StringValues(header))));
    }

    [Theory]
    [InlineData("cookie", "cookie")]
    [InlineData("cookie", "web")]
    [InlineData("", "cookie")]
    public void ReadMode_con_el_encabezado_repetido_devuelve_el_error(string first, string second)
    {
        ShouldBeInvalid(RefreshTokenCookie.ReadMode(RequestWith(new StringValues([first, second]))));
    }

    [Fact]
    public void Write_guarda_el_refresh_token_con_los_atributos_del_modo_cookie()
    {
        var response = new DefaultHttpContext().Response;

        RefreshTokenCookie.Write(response, Tokens);

        var cookie = ParseSingleSetCookie(response);
        cookie.Name.Value.ShouldBe("sgcm_refresh");
        cookie.Value.Value.ShouldBe(RefreshToken);
        cookie.HttpOnly.ShouldBeTrue();
        cookie.Secure.ShouldBeTrue();
        cookie.SameSite.ShouldBe(Microsoft.Net.Http.Headers.SameSiteMode.Strict);
        cookie.Path.Value.ShouldBe("/api/auth");
        cookie.Expires.ShouldNotBeNull().ShouldBe(RefreshTokenExpiresAt, SecondPrecision);
        cookie.MaxAge.ShouldBeNull();
    }

    [Fact]
    public void Delete_expira_la_cookie_con_el_mismo_ambito_que_la_escritura()
    {
        var response = new DefaultHttpContext().Response;

        RefreshTokenCookie.Delete(response);

        var cookie = ParseSingleSetCookie(response);
        cookie.Name.Value.ShouldBe("sgcm_refresh");
        cookie.Value.Value.ShouldBeNullOrEmpty();
        cookie.HttpOnly.ShouldBeTrue();
        cookie.Secure.ShouldBeTrue();
        cookie.SameSite.ShouldBe(Microsoft.Net.Http.Headers.SameSiteMode.Strict);
        cookie.Path.Value.ShouldBe("/api/auth");
        cookie.Expires.ShouldNotBeNull().ShouldBeLessThan(UserMother.Now);
    }

    [Fact]
    public void Read_devuelve_el_valor_de_la_cookie_o_null_si_no_vino()
    {
        var withCookie = new DefaultHttpContext().Request;
        withCookie.Headers.Cookie = $"otra=1; sgcm_refresh={RefreshToken}";

        RefreshTokenCookie.Read(withCookie).ShouldBe(RefreshToken);
        RefreshTokenCookie.Read(new DefaultHttpContext().Request).ShouldBeNull();
    }

    private static HttpRequest RequestWith(StringValues header)
    {
        var request = new DefaultHttpContext().Request;
        request.Headers[SessionModeHeader.Name] = header;
        return request;
    }

    private static SetCookieHeaderValue ParseSingleSetCookie(HttpResponse response) =>
        SetCookieHeaderValue.Parse(response.Headers.SetCookie.OfType<string>().ShouldHaveSingleItem());

    private static void ShouldBeInvalid(SGCM.Data.Domain.Common.Result<bool> mode)
    {
        mode.IsFailure.ShouldBeTrue();
        mode.Error.Code.ShouldBe("Request.InvalidSessionMode");
        mode.Error.Description.ShouldBe("El modo de sesión debe ser cookie, con un único valor.");
    }
}
