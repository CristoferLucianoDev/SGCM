using System.Net;
using System.Text;

namespace SGCM.Test.Common.Fakes;

/// <summary>
/// Manejador HTTP controlado por la prueba: responde con una respuesta o lanza una excepción
/// configurada, y guarda las peticiones recibidas para poder inspeccionarlas.
/// </summary>
public sealed class StubHttpMessageHandler : HttpMessageHandler
{
    private const string JsonContentType = "application/json";

    private readonly HttpStatusCode _statusCode;
    private readonly string _body;
    private readonly Exception? _exception;

    private StubHttpMessageHandler(HttpStatusCode statusCode, string body, Exception? exception)
    {
        _statusCode = statusCode;
        _body = body;
        _exception = exception;
    }

    /// <summary>Última petición recibida, o <c>null</c> si no llegó ninguna.</summary>
    public HttpRequestMessage? LastRequest { get; private set; }

    /// <summary>Cantidad de peticiones recibidas.</summary>
    public int RequestCount { get; private set; }

    /// <summary>Crea un manejador que responde siempre con el estado y el cuerpo JSON indicados.</summary>
    /// <param name="statusCode">Código HTTP de la respuesta.</param>
    /// <param name="body">Cuerpo de la respuesta, enviado como <c>application/json</c>.</param>
    public static StubHttpMessageHandler Responding(HttpStatusCode statusCode, string body = "") =>
        new(statusCode, body, exception: null);

    /// <summary>Crea un manejador que lanza <paramref name="exception"/> en cada petición.</summary>
    /// <param name="exception">Excepción que simula el fallo de red o el timeout.</param>
    public static StubHttpMessageHandler Throwing(Exception exception) =>
        new(HttpStatusCode.OK, string.Empty, exception);

    /// <inheritdoc />
    protected override Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        // Como el manejador real, respeta una cancelación previa del llamador.
        cancellationToken.ThrowIfCancellationRequested();

        LastRequest = request;
        RequestCount++;

        if (_exception is not null)
        {
            throw _exception;
        }

        return Task.FromResult(new HttpResponseMessage(_statusCode)
        {
            Content = new StringContent(_body, Encoding.UTF8, JsonContentType)
        });
    }
}
