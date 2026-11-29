using System.Net;
using Microsoft.Extensions.Options;
using NSubstitute;
using Serilog;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Infrastructure.ContactVerification;
using SGCM.Test.Common.Fakes;
using Shouldly;

namespace SGCM.Test.Unit.Infrastructure;

/// <summary>
/// Pruebas del verificador de teléfonos: veredictos, tolerancia a fallos del proveedor y seguridad de la key.
/// </summary>
public sealed class AbstractPhoneVerifierTests
{
    private const string PhoneNumber = "+1 809-555-0123";
    private const string ApiKey = "clave-secreta-de-prueba";
    private const string PhoneBaseUrl = "https://phoneintelligence.abstractapi.com/v1/";

    private readonly ILogger _logger = Substitute.For<ILogger>();

    public AbstractPhoneVerifierTests()
    {
        // El verificador deriva su propio logger con ForContext: se redirige al mismo sustituto.
        _logger.ForContext<AbstractPhoneVerifier>().Returns(_logger);
    }

    private static string Body(bool isValid) =>
        $$"""{ "phone_validation": { "is_valid": {{isValid.ToString().ToLowerInvariant()}} } }""";

    private AbstractPhoneVerifier CreateVerifier(StubHttpMessageHandler handler, string? apiKey = ApiKey) =>
        new(
            new HttpClient(handler),
            Options.Create(new ContactVerificationOptions
            {
                PhoneApiKey = apiKey,
                EmailBaseUrl = "https://emailreputation.abstractapi.com/v1/",
                PhoneBaseUrl = PhoneBaseUrl,
                PhoneCountry = "DO",
                TimeoutSeconds = 5
            }),
            _logger);

    private void AssertWarningLogged(string failureFragment) =>
        _logger.Received(1).Warning(
            Arg.Any<string>(),
            "teléfono",
            Arg.Is<string>(failure => failure.Contains(failureFragment)));

    [Theory]
    [InlineData(true, PhoneVerdict.Accepted)]
    [InlineData(false, PhoneVerdict.Invalid)]
    public async Task VerifyAsync_devuelve_el_veredicto_segun_la_respuesta(bool isValid, PhoneVerdict expected)
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, Body(isValid));

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(expected);
    }

    private void AssertErrorLogged(string failureFragment) =>
        _logger.Received(1).Error(
            Arg.Is<string>(template => template.Contains("revisar la key o la cuota")),
            "teléfono",
            Arg.Is<string>(failure => failure.Contains(failureFragment)));

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.Forbidden)]
    [InlineData(HttpStatusCode.UnprocessableEntity)]
    public async Task VerifyAsync_con_key_invalida_o_cuota_agotada_acepta_y_registra_un_error(HttpStatusCode statusCode)
    {
        var handler = StubHttpMessageHandler.Responding(statusCode, Body(isValid: false));

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertErrorLogged(((int)statusCode).ToString());
        _logger.DidNotReceive().Warning(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<string>());
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.InternalServerError)]
    [InlineData(HttpStatusCode.BadGateway)]
    public async Task VerifyAsync_con_error_transitorio_acepta_y_registra_un_warning(HttpStatusCode statusCode)
    {
        var handler = StubHttpMessageHandler.Responding(statusCode, Body(isValid: false));

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertWarningLogged(((int)statusCode).ToString());
        _logger.DidNotReceive().Error(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<string>());
    }

    [Fact]
    public async Task VerifyAsync_con_fallo_de_red_acepta_y_registra_el_tipo_de_excepcion()
    {
        var handler = StubHttpMessageHandler.Throwing(new HttpRequestException("sin conexion"));

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertWarningLogged(nameof(HttpRequestException));
    }

    [Fact]
    public async Task VerifyAsync_con_respuesta_que_no_es_json_acepta_y_registra_un_warning()
    {
        // ReadFromJsonAsync lanza NotSupportedException si el Content-Type de la respuesta no es JSON.
        var handler = StubHttpMessageHandler.Throwing(new NotSupportedException("media type"));

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertWarningLogged(nameof(NotSupportedException));
    }

    [Fact]
    public async Task VerifyAsync_con_json_invalido_acepta_y_registra_un_warning()
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, "esto no es json");

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertWarningLogged("JsonException");
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{ "phone_validation": {} }""")]
    public async Task VerifyAsync_con_respuesta_sin_los_campos_esperados_acepta_y_registra_un_warning(string body)
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, body);

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertWarningLogged("campos esperados");
    }

    [Fact]
    public async Task VerifyAsync_con_timeout_acepta_y_registra_un_warning()
    {
        // HttpClient lanza TaskCanceledException cuando vence su Timeout, sin que el llamador cancele.
        var handler = StubHttpMessageHandler.Throwing(new TaskCanceledException("timeout"));

        var verdict = await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        AssertWarningLogged(nameof(TaskCanceledException));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task VerifyAsync_sin_key_acepta_sin_enviar_la_peticion(string? apiKey)
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, Body(isValid: false));

        var verdict = await CreateVerifier(handler, apiKey).VerifyAsync(PhoneNumber, CancellationToken.None);

        verdict.ShouldBe(PhoneVerdict.Accepted);
        handler.RequestCount.ShouldBe(0);
    }

    [Fact]
    public async Task VerifyAsync_envia_la_key_en_el_header_y_no_en_la_url()
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, Body(isValid: true));

        await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        var request = handler.LastRequest.ShouldNotBeNull();
        request.Method.ShouldBe(HttpMethod.Get);
        request.Headers.Authorization.ShouldNotBeNull().Scheme.ShouldBe("Bearer");
        request.Headers.Authorization.Parameter.ShouldBe(ApiKey);
        request.RequestUri.ShouldNotBeNull().AbsoluteUri.ShouldNotContain(ApiKey);
    }

    [Fact]
    public async Task VerifyAsync_envia_el_telefono_codificado_y_el_pais_configurado()
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, Body(isValid: true));

        await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        handler.LastRequest.ShouldNotBeNull().RequestUri.ShouldNotBeNull().AbsoluteUri
            .ShouldBe($"{PhoneBaseUrl}?phone=%2B1%20809-555-0123&country=DO");
    }

    [Fact]
    public async Task VerifyAsync_no_registra_el_telefono_en_el_log()
    {
        var handler = StubHttpMessageHandler.Throwing(new HttpRequestException(PhoneNumber));

        await CreateVerifier(handler).VerifyAsync(PhoneNumber, CancellationToken.None);

        _logger.Received(1).Warning(
            Arg.Is<string>(template => !template.Contains(PhoneNumber)),
            Arg.Any<string>(),
            Arg.Is<string>(failure => !failure.Contains(PhoneNumber)));
    }

    [Fact]
    public async Task VerifyAsync_propaga_la_cancelacion_del_llamador()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, Body(isValid: true));

        var exception = await Record.ExceptionAsync(() => CreateVerifier(handler).VerifyAsync(PhoneNumber, cancellation.Token));

        exception.ShouldBeAssignableTo<OperationCanceledException>();
        _logger.DidNotReceive().Warning(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<string>());
    }
}
