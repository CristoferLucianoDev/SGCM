using SGCM.Data.Application.Scheduling;
using Shouldly;

namespace SGCM.Test.Unit.Application;

public class HolidaySyncOptionsValidatorTests
{
    private readonly HolidaySyncOptionsValidator _validator = new();

    private static HolidaySyncOptions ValidOptions() => new()
    {
        ExtraDaysBeyondHorizon = 30,
        MaxDatesPerRun = 30,
        RequestSpacingMilliseconds = 1100
    };

    [Fact]
    public void Configuracion_valida_pasa()
    {
        _validator.Validate(null, ValidOptions()).Succeeded.ShouldBeTrue();
    }

    [Fact]
    public void Espera_cero_entre_consultas_pasa()
    {
        var options = ValidOptions();
        options.RequestSpacingMilliseconds = 0;

        _validator.Validate(null, options).Succeeded.ShouldBeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Margen_no_positivo_falla_y_nombra_la_variable_de_entorno(int days)
    {
        var options = ValidOptions();
        options.ExtraDaysBeyondHorizon = days;

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidaySync__ExtraDaysBeyondHorizon");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Maximo_de_fechas_no_positivo_falla(int maxDates)
    {
        var options = ValidOptions();
        options.MaxDatesPerRun = maxDates;

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidaySync__MaxDatesPerRun");
    }

    [Fact]
    public void Espera_negativa_falla()
    {
        var options = ValidOptions();
        options.RequestSpacingMilliseconds = -1;

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain("HolidaySync__RequestSpacingMilliseconds");
    }
}
