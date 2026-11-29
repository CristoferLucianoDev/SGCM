namespace SGCM.Data.Application.Abstractions.ContactVerification;

/// <summary>
/// Verifica con un proveedor externo que un número de teléfono es válido.
/// </summary>
public interface IPhoneVerifier
{
    /// <summary>
    /// Verifica un teléfono que ya pasó la validación de formato.
    /// </summary>
    /// <param name="phoneNumber">Número a verificar.</param>
    /// <param name="cancellationToken">Token de cancelación del llamador.</param>
    /// <returns>
    /// <see cref="PhoneVerdict.Invalid"/> si el proveedor rechaza el número; <see cref="PhoneVerdict.Accepted"/>
    /// en cualquier otro caso, incluido cuando no se pudo verificar.
    /// </returns>
    /// <exception cref="OperationCanceledException">El llamador canceló la operación.</exception>
    Task<PhoneVerdict> VerifyAsync(string phoneNumber, CancellationToken cancellationToken);
}
