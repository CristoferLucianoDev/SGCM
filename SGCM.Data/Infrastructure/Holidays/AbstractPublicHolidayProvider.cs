using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;
using Serilog;
using SGCM.Data.Application.Abstractions.Holidays;

namespace SGCM.Data.Infrastructure.Holidays;

/// <summary>
/// Consulta los feriados de un día con Public Holidays de Abstract API. Si el proveedor no está configurado o
/// falla, devuelve <see cref="HolidayLookup.Failed"/> y el día queda sin revisar. Esta API solo acepta la key en
/// la URL, así que ni la URL ni la key se registran nunca en el log.
/// </summary>
internal sealed class AbstractPublicHolidayProvider(
    HttpClient httpClient,
    IOptions<HolidayApiOptions> options,
    ILogger logger) : IPublicHolidayProvider
{
    private const string ApiKeyParameter = "api_key";
    private const string CountryParameter = "country";
    private const string YearParameter = "year";
    private const string MonthParameter = "month";
    private const string DayParameter = "day";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    private readonly ILogger _logger = logger.ForContext<AbstractPublicHolidayProvider>();

    /// <inheritdoc />
    public async Task<HolidayLookup> GetHolidaysAsync(DateOnly date, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        if (string.IsNullOrWhiteSpace(settings.ApiKey))
        {
            _logger.Information("La consulta de feriados está desactivada: HolidayApi:ApiKey no está configurada");
            return HolidayLookup.Failed();
        }

        try
        {
            using var response = await httpClient.GetAsync(BuildUrl(settings, date), cancellationToken);
            if (response.StatusCode != HttpStatusCode.OK)
            {
                return Fail($"respuesta HTTP {(int)response.StatusCode}");
            }

            var holidays = await response.Content.ReadFromJsonAsync<List<HolidayItem>>(JsonOptions, cancellationToken);
            return holidays is null ? Fail("respuesta sin los campos esperados") : Succeed(settings, holidays);
        }
        catch (Exception exception) when (IsProviderFailure(exception, cancellationToken))
        {
            // Solo el tipo: el mensaje de la excepción podría incluir la URL con la key.
            return Fail($"excepción {exception.GetType().Name}");
        }
    }

    private static string BuildUrl(HolidayApiOptions settings, DateOnly date) =>
        $"{settings.BaseUrl}?{ApiKeyParameter}={Uri.EscapeDataString(settings.ApiKey!)}"
        + $"&{CountryParameter}={Uri.EscapeDataString(settings.CountryCode)}"
        + $"&{YearParameter}={date.Year}&{MonthParameter}={date.Month}&{DayParameter}={date.Day}";

    private static HolidayLookup Succeed(HolidayApiOptions settings, List<HolidayItem> holidays)
    {
        var names = holidays
            .Where(holiday => IsBlocking(settings, holiday))
            // name_local es el nombre en español; name queda de respaldo si viene vacío.
            .Select(holiday => string.IsNullOrWhiteSpace(holiday.NameLocal) ? holiday.Name : holiday.NameLocal)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .Select(name => name!.Trim())
            .ToList();

        return HolidayLookup.Success(names);
    }

    private static bool IsBlocking(HolidayApiOptions settings, HolidayItem holiday) =>
        holiday.Type is not null
        && settings.BlockingTypes.Any(type => string.Equals(type.Trim(), holiday.Type.Trim(), StringComparison.OrdinalIgnoreCase));

    // Si el llamador canceló, la cancelación debe propagarse; solo el timeout del HttpClient se absorbe.
    // NotSupportedException: un proxy o una página de mantenimiento puede responder 200 con un tipo que no es JSON.
    private static bool IsProviderFailure(Exception exception, CancellationToken cancellationToken) =>
        exception switch
        {
            HttpRequestException or JsonException or NotSupportedException => true,
            TaskCanceledException => !cancellationToken.IsCancellationRequested,
            _ => false
        };

    private HolidayLookup Fail(string failure)
    {
        _logger.Warning("La consulta de feriados falló y el día queda sin revisar: {Failure}", failure);
        return HolidayLookup.Failed();
    }

    private sealed record HolidayItem(string? Name, string? NameLocal, string? Type);
}
