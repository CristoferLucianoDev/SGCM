namespace SGCM.Data.Application.Abstractions.ContactVerification;

/// <summary>
/// Resultado de verificar un teléfono con un proveedor externo.
/// </summary>
public enum PhoneVerdict
{
    /// <summary>
    /// El teléfono se acepta. También se devuelve cuando no se pudo verificar (proveedor sin configurar,
    /// caído, lento o sin cuota), porque un problema del proveedor nunca debe bloquear un perfil.
    /// </summary>
    Accepted,

    /// <summary>El proveedor indica que el número no es válido.</summary>
    Invalid
}
