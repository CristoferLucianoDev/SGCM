using Shouldly;
using SGCM.Web.Hosting;

namespace SGCM.Test.Unit.Web;

/// <summary>
/// Pruebas de las reglas de validación de <see cref="ReverseProxyOptions"/>.
/// </summary>
public class ReverseProxyOptionsValidatorTests
{
    private readonly ReverseProxyOptionsValidator _validator = new();

    private static ReverseProxyOptions ValidOptions() => new() { ForwardLimit = 1 };

    [Fact]
    public void Valid_configuration_passes()
    {
        _validator.Validate(null, ValidOptions()).Succeeded.ShouldBeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Non_positive_forward_limit_fails_and_names_its_key(int forwardLimit)
    {
        var options = ValidOptions();
        options.ForwardLimit = forwardLimit;

        var result = _validator.Validate(null, options);

        result.Failed.ShouldBeTrue();
        result.FailureMessage.ShouldContain($"{ReverseProxyOptions.SectionName}:{nameof(ReverseProxyOptions.ForwardLimit)}");
    }
}
