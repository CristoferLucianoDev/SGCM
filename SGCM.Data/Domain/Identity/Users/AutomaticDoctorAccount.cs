using System.Globalization;

namespace SGCM.Data.Domain.Identity.Users;

/// <summary>
/// Regla de las cuentas de médico que se generan de forma automática: el médico número N
/// recibe el correo <c>medicoN@sgcm.com.do</c> y la contraseña temporal <c>sgcm#NNNN</c>
/// (el número con al menos cuatro dígitos). La contraseña es predecible, por eso la cuenta
/// nace con cambio obligatorio de contraseña y no puede usarse para nada más.
/// </summary>
public static class AutomaticDoctorAccount
{
    /// <summary>Dominio de los correos automáticos.</summary>
    public const string EmailDomain = "sgcm.com.do";

    private const string EmailPrefix = "medico";
    private const string PasswordPrefix = "sgcm#";

    /// <summary>
    /// Expresión regular (sintaxis POSIX de PostgreSQL y de .NET) con la que se reconoce un correo
    /// automático y se extrae su número en el primer grupo. Admite hasta nueve dígitos para que el
    /// número siguiente quepa siempre en un <see cref="int"/>.
    /// </summary>
    public const string EmailPattern = "^medico([0-9]{1,9})@sgcm\\.com\\.do$";

    /// <summary>Correo del médico automático número <paramref name="number"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException">Si el número no es positivo.</exception>
    public static string EmailFor(int number)
    {
        EnsurePositive(number);
        return $"{EmailPrefix}{number}@{EmailDomain}";
    }

    /// <summary>Contraseña temporal del médico automático número <paramref name="number"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException">Si el número no es positivo.</exception>
    public static string PasswordFor(int number)
    {
        EnsurePositive(number);
        return PasswordPrefix + number.ToString("D4", CultureInfo.InvariantCulture);
    }

    private static void EnsurePositive(int number) => ArgumentOutOfRangeException.ThrowIfNegativeOrZero(number);
}
