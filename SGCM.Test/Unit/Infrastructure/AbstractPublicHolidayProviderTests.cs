using System.Net;
using Microsoft.Extensions.Options;
using NSubstitute;
using Serilog;
using SGCM.Data.Infrastructure.Holidays;
using SGCM.Test.Common.Fakes;
using Shouldly;

namespace SGCM.Test.Unit.Infrastructure;

/// <summary>
/// Pruebas del proveedor de feriados: filtro por tipo, nombres, tolerancia a fallos y que la key no llegue al log.
/// </summary>
public sealed class AbstractPublicHolidayProviderTests
{
    private const string ApiKey = "clave-secreta-de-prueba";
    private const string BaseUrl = "https://holidays.abstractapi.com/v1/";

    private static readonly DateOnly Date = new(2027, 1, 21);

    private readonly ILogger _logger = Substitute.For<ILogger>();

    public AbstractPublicHolidayProviderTests()
    {
        // El proveedor deriva su propio logger con ForContext: se redirige al mismo sustituto.
        _logger.ForContext<AbstractPublicHolidayProvider>().Returns(_logger);
    }

    private AbstractPublicHolidayProvider CreateProvider(
        StubHttpMessageHandler handler, string? apiKey = ApiKey, params string[] blockingTypes) =>
        new(
            new HttpClient(handler),
            Options.Create(new HolidayApiOptions
            {
                ApiKey = apiKey,
                BaseUrl = BaseUrl,
                CountryCode = "DO",
                BlockingTypes = blockingTypes.Length == 0 ? ["National"] : [.. blockingTypes],
                TimeoutSeconds = 5
            }),
            _logger);

    private void AssertWarningLogged(string failureFragment) =>
        _logger.Received(1).Warning(
            Arg.Any<string>(),
            Arg.Is<string>(failure => failure.Contains(failureFragment)));

    [Fact]
    public async Task GetHolidaysAsync_envia_la_key_el_pais_y_la_fecha_en_la_url()
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, "[]");

        await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        var request = handler.LastRequest.ShouldNotBeNull();
        request.Method.ShouldBe(HttpMethod.Get);
        request.RequestUri.ShouldNotBeNull().AbsoluteUri
            .ShouldBe($"{BaseUrl}?api_key={ApiKey}&country=DO&year=2027&month=1&day=21");
    }

    [Fact]
    public async Task GetHolidaysAsync_solo_devuelve_los_tipos_que_bloquean_sin_distinguir_mayusculas()
    {
        const string body = """
            [
              { "name": "New Year", "name_local": "Año Nuevo", "type": "NATIONAL" },
              { "name": "Valentine's Day", "name_local": "San Valentín", "type": "Observance" },
              { "name": "Local fair", "name_local": "Feria", "type": "Local" },
              { "name": "Epiphany", "name_local": "Día de los Reyes", "type": "national" }
            ]
            """;
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, body);

        var lookup = await CreateProvider(handler, ApiKey, "National").GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeTrue();
        lookup.HolidayNames.ShouldBe(["Año Nuevo", "Día de los Reyes"]);
    }

    [Fact]
    public async Task GetHolidaysAsync_acepta_varios_tipos_bloqueantes()
    {
        const string body = """
            [
              { "name": "A", "name_local": "Nacional", "type": "National" },
              { "name": "B", "name_local": "Religioso", "type": "Religious" },
              { "name": "C", "name_local": "Local", "type": "Local" }
            ]
            """;
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, body);

        var lookup = await CreateProvider(handler, ApiKey, "national", "RELIGIOUS").GetHolidaysAsync(Date, CancellationToken.None);

        lookup.HolidayNames.ShouldBe(["Nacional", "Religioso"]);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task GetHolidaysAsync_sin_nombre_local_usa_el_nombre_en_ingles(string? nameLocal)
    {
        var item = nameLocal is null
            ? """[{ "name": "New Year's Day", "type": "National" }]"""
            : $$"""[{ "name": "New Year's Day", "name_local": "{{nameLocal}}", "type": "National" }]""";
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, item);

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.HolidayNames.ShouldBe(["New Year's Day"]);
    }

    [Fact]
    public async Task GetHolidaysAsync_ignora_un_feriado_sin_ningun_nombre()
    {
        var handler = StubHttpMessageHandler.Responding(
            HttpStatusCode.OK, """[{ "name": "", "name_local": "", "type": "National" }]""");

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeTrue();
        lookup.HolidayNames.ShouldBeEmpty();
    }

    [Fact]
    public async Task GetHolidaysAsync_con_arreglo_vacio_es_exito_sin_feriados()
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, "[]");

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeTrue();
        lookup.HolidayNames.ShouldBeEmpty();
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.UnprocessableEntity)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.InternalServerError)]
    public async Task GetHolidaysAsync_con_error_http_falla_y_registra_un_warning(HttpStatusCode statusCode)
    {
        var handler = StubHttpMessageHandler.Responding(
            statusCode, """[{ "name": "X", "name_local": "X", "type": "National" }]""");

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        lookup.HolidayNames.ShouldBeEmpty();
        AssertWarningLogged(((int)statusCode).ToString());
    }

    [Fact]
    public async Task GetHolidaysAsync_con_fallo_de_red_falla_y_registra_el_tipo_de_excepcion()
    {
        var handler = StubHttpMessageHandler.Throwing(new HttpRequestException("sin conexion"));

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        AssertWarningLogged(nameof(HttpRequestException));
    }

    [Theory]
    [InlineData("esto no es json")]
    [InlineData("""{ "error": "no es un arreglo" }""")]
    public async Task GetHolidaysAsync_con_json_invalido_falla_y_registra_un_warning(string body)
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, body);

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        AssertWarningLogged("JsonException");
    }

    [Fact]
    public async Task GetHolidaysAsync_con_respuesta_nula_falla_y_registra_un_warning()
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, "null");

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        AssertWarningLogged("campos esperados");
    }

    [Fact]
    public async Task GetHolidaysAsync_con_respuesta_que_no_es_json_falla_y_registra_un_warning()
    {
        // ReadFromJsonAsync lanza NotSupportedException si el Content-Type de la respuesta no es JSON.
        var handler = StubHttpMessageHandler.Throwing(new NotSupportedException("media type"));

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        AssertWarningLogged(nameof(NotSupportedException));
    }

    [Fact]
    public async Task GetHolidaysAsync_con_timeout_falla_y_registra_un_warning()
    {
        // HttpClient lanza TaskCanceledException cuando vence su Timeout, sin que el llamador cancele.
        var handler = StubHttpMessageHandler.Throwing(new TaskCanceledException("timeout"));

        var lookup = await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        AssertWarningLogged(nameof(TaskCanceledException));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task GetHolidaysAsync_sin_key_falla_sin_enviar_la_peticion_y_lo_registra_en_information(string? apiKey)
    {
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, "[]");

        var lookup = await CreateProvider(handler, apiKey).GetHolidaysAsync(Date, CancellationToken.None);

        lookup.Succeeded.ShouldBeFalse();
        handler.RequestCount.ShouldBe(0);
        _logger.Received(1).Information(Arg.Any<string>());
    }

    [Fact]
    public async Task GetHolidaysAsync_no_registra_la_key_ni_la_url_en_el_log()
    {
        var handler = StubHttpMessageHandler.Throwing(new HttpRequestException($"{BaseUrl}?api_key={ApiKey}"));

        await CreateProvider(handler).GetHolidaysAsync(Date, CancellationToken.None);

        _logger.Received(1).Warning(
            Arg.Is<string>(template => !template.Contains(ApiKey)),
            Arg.Is<string>(failure => !failure.Contains(ApiKey) && !failure.Contains(BaseUrl)));
    }

    [Fact]
    public async Task GetHolidaysAsync_propaga_la_cancelacion_del_llamador()
    {
        using var cancellation = new CancellationTokenSource();
        await cancellation.CancelAsync();
        var handler = StubHttpMessageHandler.Responding(HttpStatusCode.OK, "[]");

        var exception = await Record.ExceptionAsync(
            () => CreateProvider(handler).GetHolidaysAsync(Date, cancellation.Token));

        exception.ShouldBeAssignableTo<OperationCanceledException>();
        _logger.DidNotReceive().Warning(Arg.Any<string>(), Arg.Any<string>());
    }
}
