namespace SGCM.Data.Application.Abstractions.ContactVerification;

/// <summary>
/// Resultado de verificar un correo con un proveedor externo.
/// </summary>
public enum EmailVerdict
{
    /// <summary>
    /// El correo se acepta. También se devuelve cuando no se pudo verificar (proveedor sin configurar,
    /// caído, lento o sin cuota), porque un problema del proveedor nunca debe bloquear un registro.
    /// </summary>
    Accepted,

    /// <summary>El correo no existe o no puede recibir mensajes.</summary>
    Undeliverable,

    /// <summary>El correo pertenece a un servicio de correos temporales.</summary>
    Disposable
}
