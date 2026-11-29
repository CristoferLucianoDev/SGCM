using Microsoft.Extensions.Options;
using Serilog;
using SGCM.Data.Application.Abstractions.ContactVerification;

namespace SGCM.Data.Infrastructure.ContactVerification;

/// <summary>
/// Verifica teléfonos con Phone Intelligence de Abstract API. Ante cualquier problema del proveedor
/// acepta el número y deja un registro en el log: un fallo externo nunca debe bloquear un perfil.
/// </summary>
internal sealed class AbstractPhoneVerifier(
    HttpClient httpClient,
    IOptions<ContactVerificationOptions> options,
    ILogger logger)
    : AbstractApiClient<PhoneResponse>(httpClient, logger.ForContext<AbstractPhoneVerifier>(), "teléfono"), IPhoneVerifier
{
    private const string PhoneParameter = "phone";
    private const string CountryParameter = "country";

    /// <inheritdoc />
    public async Task<PhoneVerdict> VerifyAsync(string phoneNumber, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var response = await FetchAsync(settings.PhoneApiKey, () => BuildUrl(settings, phoneNumber), cancellationToken);

        return response?.PhoneValidation?.IsValid == false ? PhoneVerdict.Invalid : PhoneVerdict.Accepted;
    }

    /// <inheritdoc />
    protected override bool HasExpectedFields(PhoneResponse response) =>
        response.PhoneValidation?.IsValid is not null;

    private static string BuildUrl(ContactVerificationOptions settings, string phoneNumber) =>
        $"{settings.PhoneBaseUrl}?{PhoneParameter}={Uri.EscapeDataString(phoneNumber)}"
        + $"&{CountryParameter}={Uri.EscapeDataString(settings.PhoneCountry)}";
}

internal sealed record PhoneResponse(PhoneValidation? PhoneValidation);

internal sealed record PhoneValidation(bool? IsValid);
