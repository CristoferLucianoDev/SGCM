using Serilog;
using Serilog.Events;
using SGCM.Data.Infrastructure;
using SGCM.Web.Hosting;
using SGCM.Data.Application;
using SGCM.Web.Jobs;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Web.Api.Infrastructure;

namespace SGCM.Web;

public class Program
{
    private const string HealthPath = "/health";

    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddSgcmLogging(builder.Configuration);
        builder.Services.AddSgcmOptions(builder.Configuration);
        builder.Services.AddSgcmForwardedHeaders();
        builder.Services.AddSgcmAuthentication();
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
        builder.Services.AddSgcmRateLimiting();
        builder.Services.AddApplication();
        builder.Services.AddInfrastructure();
        builder.Services.AddSgcmJobs();
        builder.Services.AddSgcmApiDocumentation();

        // Chequeo de vida sin dependencias: lo consulta el ping externo que evita que el host gratuito
        // apague el servicio. No toca la base a propósito, para no abrir una conexión a Supabase con cada ping.
        builder.Services.AddHealthChecks();

        builder.Services.AddControllersWithViews(options =>
        {
            // La validación de datos la hace FluentValidation; así todo error de la API lleva su código.
            options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
            options.Filters.Add<PendingStepFilter>();
        });

        var app = builder.Build();

        // Primero de todos: el log, HSTS, la redirección HTTPS, el rate limiter y la autenticación
        // deben ver la IP y el esquema reales del cliente, no los del proxy.
        app.UseForwardedHeaders();

        app.UseSerilogRequestLogging(options => options.GetLevel = GetRequestLogLevel);

        if (!app.Environment.IsDevelopment())
        {
            app.UseExceptionHandler("/Home/Error");
            app.UseHsts();
        }

        app.UseSgcmApiDocumentation();

        app.UseHttpsRedirection();
        app.UseStaticFiles();

        app.UseRouting();

        // Después de UseRouting, para que vea la política del endpoint.
        app.UseRateLimiter();

        app.UseAuthentication();
        app.UseAuthorization();

        app.MapHealthChecks(HealthPath).AllowAnonymous();

        app.MapControllerRoute(
            name: "default",
            pattern: "{controller=Home}/{action=Index}/{id?}");

        app.Run();
    }

    // El ping externo consulta /health todo el tiempo: va a Verbose para no llenar el log. Un error
    // o un 5xx se registra igual que en cualquier otra ruta, para no ocultar un chequeo caído.
    private static LogEventLevel GetRequestLogLevel(HttpContext httpContext, double elapsedMilliseconds, Exception? exception)
    {
        if (exception is not null || httpContext.Response.StatusCode >= StatusCodes.Status500InternalServerError)
        {
            return LogEventLevel.Error;
        }

        return httpContext.Request.Path.Equals(HealthPath, StringComparison.OrdinalIgnoreCase)
            ? LogEventLevel.Verbose
            : LogEventLevel.Information;
    }
}
