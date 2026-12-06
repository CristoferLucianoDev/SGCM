using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using System.Text;
using SGCM.Data.Application;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Identity.Commands.CreateAdministratorAccount;
using SGCM.Data.Application.Identity.Commands.CreateAutomaticDoctorAccount;
using SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Infrastructure;
using SGCM.Data.Infrastructure.Persistence;
using Serilog.Core;

namespace SGCM.Provisioning;

/// <summary>
/// Herramienta de administración para dar de alta cuentas de médico y de administrador. Usa los
/// mismos comandos que el panel del administrador de la web (SGCM.Web, api/doctor-accounts). No se
/// despliega con la web: la ejecuta un administrador con acceso a la cadena de conexión, que se
/// lee de los user-secrets (esta herramienta comparte el UserSecretsId de SGCM.Web) en desarrollo
/// o de la variable de entorno ConnectionStrings__SgcmDatabase.
/// </summary>
internal static class Program
{
    private const string CreateDoctorVerb = "crear-medico";
    private const string CreateAutomaticDoctorVerb = "crear-medico-automatico";
    private const string CreateAdministratorVerb = "crear-administrador";
    private const char PasswordMask = '*';

    private const int Success = 0;
    private const int UsageError = 1;
    private const int CommandFailed = 2;
    private const int ConfigurationError = 3;

    public static async Task<int> Main(string[] args)
    {
        var isValid = args.Length switch
        {
            1 => args[0] == CreateAutomaticDoctorVerb,
            2 => args[0] == CreateDoctorVerb || args[0] == CreateAdministratorVerb,
            _ => false
        };
        if (!isValid)
        {
            PrintUsage();
            return UsageError;
        }

        await using var provider = BuildServiceProvider();

        try
        {
            // Valida la configuración antes de tocar la base, para dar un mensaje claro.
            _ = provider.GetRequiredService<IOptions<DatabaseOptions>>().Value;
        }
        catch (OptionsValidationException exception)
        {
            Console.Error.WriteLine("Configuración inválida:");
            foreach (var failure in exception.Failures)
            {
                Console.Error.WriteLine($"  {failure}");
            }

            return ConfigurationError;
        }

        return args[0] switch
        {
            CreateAutomaticDoctorVerb => await CreateAutomaticDoctorAsync(provider),
            CreateDoctorVerb => await CreateDoctorAsync(provider, args[1]),
            _ => await CreateAdministratorAsync(provider, args[1])
        };
    }

    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets(typeof(Program).Assembly, optional: true)
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();

        services.AddOptions<DatabaseOptions>().Bind(configuration.GetSection(DatabaseOptions.SectionName));
        services.AddSingleton<IValidateOptions<DatabaseOptions>, DatabaseOptionsValidator>();

        // La salida de la herramienta es su resultado; los logs internos se descartan.
        services.AddSingleton<Serilog.ILogger>(Logger.None);

        services.AddApplication();
        services.AddInfrastructure();

        return services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true });
    }

    private static async Task<int> CreateDoctorAsync(ServiceProvider provider, string email)
    {
        await using var scope = provider.CreateAsyncScope();
        var handler = scope.ServiceProvider
            .GetRequiredService<ICommandHandler<CreateDoctorAccountCommand, CreateDoctorAccountResult>>();

        var result = await handler.HandleAsync(new CreateDoctorAccountCommand(email), CancellationToken.None);

        return PrintDoctorAccount(result);
    }

    private static async Task<int> CreateAutomaticDoctorAsync(ServiceProvider provider)
    {
        await using var scope = provider.CreateAsyncScope();
        var handler = scope.ServiceProvider
            .GetRequiredService<ICommandHandler<CreateAutomaticDoctorAccountCommand, CreateDoctorAccountResult>>();

        var result = await handler.HandleAsync(new CreateAutomaticDoctorAccountCommand(), CancellationToken.None);

        return PrintDoctorAccount(result);
    }

    private static int PrintDoctorAccount(Result<CreateDoctorAccountResult> result)
    {
        if (result.IsFailure)
        {
            Console.Error.WriteLine($"No se creó la cuenta: {result.Error.Description} ({result.Error.Code})");
            return CommandFailed;
        }

        Console.WriteLine($"Cuenta de médico creada: {result.Value.Email}");
        Console.WriteLine($"Contraseña temporal: {result.Value.TemporaryPassword}");
        Console.WriteLine("Entrégala al médico. No se volverá a mostrar.");

        return Success;
    }

    private static async Task<int> CreateAdministratorAsync(ServiceProvider provider, string email)
    {
        // La contraseña no se acepta como argumento para que no quede en el historial de la terminal.
        if (Console.IsInputRedirected)
        {
            Console.Error.WriteLine("La contraseña se escribe en una consola interactiva; no se puede leer de una entrada redirigida.");
            return UsageError;
        }

        string password;
        try
        {
            password = ReadHidden("Contraseña: ");
            var confirmation = ReadHidden("Repite la contraseña: ");
            if (!string.Equals(password, confirmation, StringComparison.Ordinal))
            {
                Console.Error.WriteLine("Las contraseñas no coinciden.");
                return CommandFailed;
            }
        }
        catch (InvalidOperationException)
        {
            // ReadKey exige una consola real: falla sin TTY o con la salida de error redirigida.
            Console.Error.WriteLine("No se pudo leer la contraseña: ejecuta la herramienta en una consola interactiva.");
            return UsageError;
        }

        try
        {
            await using var scope = provider.CreateAsyncScope();
            var handler = scope.ServiceProvider
                .GetRequiredService<ICommandHandler<CreateAdministratorAccountCommand, int>>();

            var result = await handler.HandleAsync(new CreateAdministratorAccountCommand(email, password), CancellationToken.None);

            if (result.IsFailure)
            {
                Console.Error.WriteLine($"No se creó la cuenta: {result.Error.Description} ({result.Error.Code})");
                return CommandFailed;
            }

            // Se muestra el correo normalizado, que es el que quedó guardado.
            var stored = Email.Create(email);
            Console.WriteLine($"Cuenta de administrador creada: {(stored.IsSuccess ? stored.Value.Value : email)} (id {result.Value})");

            return Success;
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // Base caída o alta simultánea con el mismo correo: salida controlada, sin volcar la pila.
            Console.Error.WriteLine($"No se creó la cuenta: {exception.GetType().Name}. Revisa la conexión e inténtalo de nuevo.");
            return CommandFailed;
        }
    }

    /// <summary>
    /// Lee una línea sin mostrarla: un asterisco por carácter, y Backspace borra el último.
    /// </summary>
    private static string ReadHidden(string prompt)
    {
        Console.Error.Write(prompt);
        var typed = new StringBuilder();

        while (true)
        {
            var key = Console.ReadKey(intercept: true);

            if (key.Key == ConsoleKey.Enter)
            {
                Console.Error.WriteLine();
                return typed.ToString();
            }

            if (key.Key == ConsoleKey.Backspace)
            {
                if (typed.Length > 0)
                {
                    typed.Length--;
                    Console.Error.Write("\b \b");
                }

                continue;
            }

            if (!char.IsControl(key.KeyChar))
            {
                typed.Append(key.KeyChar);
                Console.Error.Write(PasswordMask);
            }
        }
    }

    private static void PrintUsage()
    {
        Console.Error.WriteLine("Uso:");
        Console.Error.WriteLine($"  dotnet run --project SGCM.Provisioning -- {CreateDoctorVerb} <correo>");
        Console.Error.WriteLine($"  dotnet run --project SGCM.Provisioning -- {CreateAutomaticDoctorVerb}");
        Console.Error.WriteLine($"  dotnet run --project SGCM.Provisioning -- {CreateAdministratorVerb} <correo>");
        Console.Error.WriteLine("  (la contraseña del administrador se pide por consola, nunca como argumento)");
    }
}