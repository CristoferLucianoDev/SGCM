using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Serilog;

namespace SGCM.Data.Infrastructure.ContactVerification;

/// <summary>
/// Base de los verificadores de Abstract API: envía la petición con la key en el header, clasifica los
/// fallos del proveedor y los registra sin incluir el dato verificado. Ante cualquier fallo devuelve
/// <c>null</c>, y cada verificador lo traduce a "aceptado": un problema del proveedor nunca bloquea al usuario.
/// </summary>
/// <typeparam name="TResponse">Forma del JSON que devuelve el proveedor.</typeparam>
/// <param name="httpClient">Cliente tipado, con el timeout ya configurado.</param>
/// <param name="logger">Logger del verificador concreto.</param>
/// <param name="verificationName">Nombre de la verificación que se muestra en el log, por ejemplo "correo".</param>
internal abstract class AbstractApiClient<TResponse>(HttpClient httpClient, ILogger logger, string verificationName)
    where TResponse : class
{
    private const string BearerScheme = "Bearer";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    /// <summary>Indica si la respuesta trae los campos que el verificador necesita para decidir.</summary>
    /// <param name="response">Respuesta ya deserializada.</param>
    protected abstract bool HasExpectedFields(TResponse response);

    /// <summary>
    /// Consulta al proveedor y devuelve su respuesta si es utilizable.
    /// </summary>
    /// <param name="apiKey">Key del proveedor. Vacía, la verificación está desactivada y no se envía nada.</param>
    /// <param name="buildUrl">Construye la URL completa; solo se invoca si hay key.</param>
    /// <param name="cancellationToken">Token de cancelación del llamador.</param>
    /// <returns>La respuesta, o <c>null</c> si no hay key o el proveedor falló.</returns>
    /// <exception cref="OperationCanceledException">El llamador canceló la operación.</exception>
    protected async Task<TResponse?> FetchAsync(
        string? apiKey, Func<string> buildUrl, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            return null;
        }

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, buildUrl());
            // La key va en el header para que nunca quede en la URL ni en los logs de HTTP.
            request.Headers.Authorization = new AuthenticationHeaderValue(BearerScheme, apiKey);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            return await ReadAsync(response, cancellationToken);
        }
        catch (Exception exception) when (IsProviderFailure(exception, cancellationToken))
        {
            // Solo el tipo: el mensaje de la excepción podría incluir la URL con el dato verificado.
            LogWarning($"excepción {exception.GetType().Name}");
            return null;
        }
    }

    private async Task<TResponse?> ReadAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        if (response.StatusCode != HttpStatusCode.OK)
        {
            LogHttpFailure(response.StatusCode);
            return null;
        }

        var body = await response.Content.ReadFromJsonAsync<TResponse>(JsonOptions, cancellationToken);
        if (body is null || !HasExpectedFields(body))
        {
            LogWarning("respuesta sin los campos esperados");
            return null;
        }

        return body;
    }

    // Si el llamador canceló, la cancelación debe propagarse; solo el timeout del HttpClient se absorbe.
    // NotSupportedException: un proxy o una página de mantenimiento puede responder 200 con un tipo que no es JSON.
    private static bool IsProviderFailure(Exception exception, CancellationToken cancellationToken) =>
        exception switch
        {
            HttpRequestException or JsonException or NotSupportedException => true,
            TaskCanceledException => !cancellationToken.IsCancellationRequested,
            _ => false
        };

    // 401, 403 y 422 indican key inválida o cuota agotada: no se arreglan solos, así que se registran como Error.
    // Los demás (429, 5xx) son transitorios y quedan como Warning.
    private void LogHttpFailure(HttpStatusCode statusCode)
    {
        var failure = $"respuesta HTTP {(int)statusCode}";
        if (statusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden or HttpStatusCode.UnprocessableEntity)
        {
            logger.Error(
                "La verificación de {Verification} quedó desactivada hasta revisar la key o la cuota de Abstract: {Failure}",
                verificationName,
                failure);
            return;
        }

        LogWarning(failure);
    }

    private void LogWarning(string failure) =>
        logger.Warning(
            "La verificación de {Verification} se omitió y se aceptó el dato: {Failure}",
            verificationName,
            failure);
}
