using Microsoft.Extensions.Options;
using Serilog;
using SGCM.Data.Application.Abstractions.ContactVerification;

namespace SGCM.Data.Infrastructure.ContactVerification;

/// <summary>
/// Verifica correos con Email Intelligence de Abstract API. Ante cualquier problema del proveedor
/// acepta el correo y deja un registro en el log: un fallo externo nunca debe bloquear un registro.
/// </summary>
internal sealed class AbstractEmailVerifier(
    HttpClient httpClient,
    IOptions<ContactVerificationOptions> options,
    ILogger logger)
    : AbstractApiClient<EmailResponse>(httpClient, logger.ForContext<AbstractEmailVerifier>(), "correo"), IEmailVerifier
{
    private const string EmailParameter = "email";
    private const string UndeliverableStatus = "undeliverable";
    private const string UnavailableServerDetail = "unavailable_server";

    /// <inheritdoc />
    public async Task<EmailVerdict> VerifyAsync(string email, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var response = await FetchAsync(
            settings.EmailApiKey,
            () => $"{settings.EmailBaseUrl}?{EmailParameter}={Uri.EscapeDataString(email)}",
            cancellationToken);

        return response is null ? EmailVerdict.Accepted : Decide(response);
    }

    /// <inheritdoc />
    protected override bool HasExpectedFields(EmailResponse response) =>
        response.EmailDeliverability?.Status is not null && response.EmailQuality?.IsDisposable is not null;

    private static EmailVerdict Decide(EmailResponse response)
    {
        if (response.EmailQuality!.IsDisposable == true)
        {
            return EmailVerdict.Disposable;
        }

        // unavailable_server es un fallo temporal del servidor del destinatario, no un correo inexistente.
        var isUndeliverable = response.EmailDeliverability!.Status == UndeliverableStatus
            && response.EmailDeliverability.StatusDetail != UnavailableServerDetail;

        return isUndeliverable ? EmailVerdict.Undeliverable : EmailVerdict.Accepted;
    }
}

internal sealed record EmailResponse(EmailDeliverability? EmailDeliverability, EmailQuality? EmailQuality);

internal sealed record EmailDeliverability(string? Status, string? StatusDetail);

internal sealed record EmailQuality(bool? IsDisposable);
