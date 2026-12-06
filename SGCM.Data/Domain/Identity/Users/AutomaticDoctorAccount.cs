using System.Globalization;
using System.Text.RegularExpressions;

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
    /// Mayor número que se asigna a una cuenta automática: el mayor de nueve dígitos. Así el número
    /// siguiente, que puede ser <c>MaxNumber + 1</c>, cabe en un <see cref="int"/>, y todo correo que
    /// <see cref="EmailFor"/> genera lo reconoce <see cref="EmailPattern"/>.
    /// </summary>
    public const int MaxNumber = 999_999_999;

    /// <summary>
    /// Expresión regular (sintaxis POSIX de PostgreSQL y de .NET) con la que se reconoce un correo
    /// automático y se extrae su número en el primer grupo. Admite de uno a nueve dígitos, el mismo
    /// rango que <see cref="MaxNumber"/>.
    /// </summary>
    public const string EmailPattern = "^medico([0-9]{1,9})@sgcm\\.com\\.do$";

    /// <summary>
    /// Indica si el correo ya normalizado tiene la forma de una cuenta automática, aunque la haya
    /// creado el administrador a mano.
    /// </summary>
    public static bool IsAutomaticEmail(string email) =>
        Regex.IsMatch(email, EmailPattern, RegexOptions.CultureInvariant);

    /// <summary>Correo del médico automático número <paramref name="number"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException">Si el número no está entre 1 y <see cref="MaxNumber"/>.</exception>
    public static string EmailFor(int number)
    {
        EnsureInRange(number);
        return $"{EmailPrefix}{number}@{EmailDomain}";
    }

    /// <summary>Contraseña temporal del médico automático número <paramref name="number"/>.</summary>
    /// <exception cref="ArgumentOutOfRangeException">Si el número no está entre 1 y <see cref="MaxNumber"/>.</exception>
    public static string PasswordFor(int number)
    {
        EnsureInRange(number);
        return PasswordPrefix + number.ToString("D4", CultureInfo.InvariantCulture);
    }

    private static void EnsureInRange(int number)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(number);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(number, MaxNumber);
    }
}
