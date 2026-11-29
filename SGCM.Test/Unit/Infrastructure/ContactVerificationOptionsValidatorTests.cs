using SGCM.Data.Infrastructure.ContactVerification;
using Shouldly;

namespace SGCM.Test.Unit.Infrastructure;

public class ContactVerificationOptionsValidatorTests
{
    private readonly ContactVerificationOptionsValidator _validator = new();

    private static ContactVerificationOptions ValidOptions() => new()
    {
        EmailBaseUrl = "https://emailreputation.abstractapi.com/v1/",
        PhoneBaseUrl = "https://phoneintelligence.abstractapi.com/v1/",
        PhoneCountry = "DO",
        TimeoutSeconds = 5
    };

    [Fact]
    public void Configuracion_valida_sin_keys_pasa()
    {
        _validator.Validate(null, ValidOptions()).Succeeded.ShouldBeTrue();
    }

    [Fact]
    public void Configuracion_valida_con_keys_pasa()
    {
        var options = ValidOptions();
        options.EmailApiKey = "clave-de-correo";
        options.PhoneApiKey = "clave-de-telefono";

        _validator.Validate(null, options).Succeeded.ShouldBeTrue();
    }

    [Fact]
    public void Sin_url_de_correo_falla_y_nombra_la_variable_de_entorno()
    {
        var options = ValidOptions();
        options.EmailBaseUrl = "";

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("ContactVerification__EmailBaseUrl");
    }

    [Fact]
    public void Url_de_telefono_sin_https_falla()
    {
        var options = ValidOptions();
        options.PhoneBaseUrl = "http://phoneintelligence.abstractapi.com/v1/";

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("ContactVerification__PhoneBaseUrl");
    }

    [Fact]
    public void Sin_pais_falla_y_nombra_la_variable_de_entorno()
    {
        var options = ValidOptions();
        options.PhoneCountry = "";

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("ContactVerification__PhoneCountry");
    }

    [Theory]
    [InlineData("D")]
    [InlineData("DOM")]
    [InlineData("D1")]
    [InlineData("1 ")]
    public void Pais_que_no_tiene_exactamente_dos_letras_falla(string country)
    {
        var options = ValidOptions();
        options.PhoneCountry = country;

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("ContactVerification__PhoneCountry");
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
        result.FailureMessage.ShouldContain("ContactVerification__TimeoutSeconds");
    }
}
