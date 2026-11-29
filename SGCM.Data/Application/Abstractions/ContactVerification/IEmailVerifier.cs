namespace SGCM.Data.Application.Abstractions.ContactVerification;

/// <summary>
/// Verifica con un proveedor externo que un correo existe y no es temporal.
/// </summary>
public interface IEmailVerifier
{
    /// <summary>
    /// Verifica un correo que ya pasó la validación de formato.
    /// </summary>
    /// <param name="email">Correo a verificar.</param>
    /// <param name="cancellationToken">Token de cancelación del llamador.</param>
    /// <returns>
    /// <see cref="EmailVerdict.Undeliverable"/> o <see cref="EmailVerdict.Disposable"/> si el proveedor
    /// rechaza el correo; <see cref="EmailVerdict.Accepted"/> en cualquier otro caso, incluido cuando
    /// no se pudo verificar.
    /// </returns>
    /// <exception cref="OperationCanceledException">El llamador canceló la operación.</exception>
    Task<EmailVerdict> VerifyAsync(string email, CancellationToken cancellationToken);
}
