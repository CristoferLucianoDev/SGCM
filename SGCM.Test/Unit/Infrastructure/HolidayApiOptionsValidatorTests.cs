using SGCM.Data.Infrastructure.Holidays;
using Shouldly;

namespace SGCM.Test.Unit.Infrastructure;

public class HolidayApiOptionsValidatorTests
{
    private readonly HolidayApiOptionsValidator _validator = new();

    private static HolidayApiOptions ValidOptions() => new()
    {
        BaseUrl = "https://holidays.abstractapi.com/v1/",
        CountryCode = "DO",
        BlockingTypes = ["National"],
        TimeoutSeconds = 5
    };

    [Fact]
    public void Configuracion_valida_sin_key_pasa()
    {
        _validator.Validate(null, ValidOptions()).Succeeded.ShouldBeTrue();
    }

    [Fact]
    public void Configuracion_valida_con_key_pasa()
    {
        var options = ValidOptions();
        options.ApiKey = "clave-de-prueba";

        _validator.Validate(null, options).Succeeded.ShouldBeTrue();
    }

    [Fact]
    public void Sin_url_falla_y_nombra_la_variable_de_entorno()
    {
        var options = ValidOptions();
        options.BaseUrl = "";

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidayApi__BaseUrl");
    }

    [Fact]
    public void Url_sin_https_falla()
    {
        var options = ValidOptions();
        options.BaseUrl = "http://holidays.abstractapi.com/v1/";

        _validator.Validate(null, options).Failed.ShouldBeTrue();
    }

    [Fact]
    public void Sin_pais_falla_y_nombra_la_variable_de_entorno()
    {
        var options = ValidOptions();
        options.CountryCode = "";

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidayApi__CountryCode");
    }

    [Theory]
    [InlineData("D")]
    [InlineData("DOM")]
    [InlineData("D1")]
    public void Pais_que_no_tiene_exactamente_dos_letras_falla(string country)
    {
        var options = ValidOptions();
        options.CountryCode = country;

        _validator.Validate(null, options).Failed.ShouldBeTrue();
    }

    [Fact]
    public void Sin_tipos_de_feriado_falla_y_nombra_la_variable_de_entorno()
    {
        var options = ValidOptions();
        options.BlockingTypes = [];

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidayApi__BlockingTypes");
    }

    [Fact]
    public void Con_tipos_en_blanco_falla()
    {
        var options = ValidOptions();
        options.BlockingTypes = ["  "];

        _validator.Validate(null, options).Failed.ShouldBeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Timeout_no_positivo_falla(int timeoutSeconds)
    {
        var options = ValidOptions();
        options.TimeoutSeconds = timeoutSeconds;

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidayApi__TimeoutSeconds");
    }
}
