using SGCM.Data.Application.People.Queries.GetMyPatientProfile;

namespace SGCM.Data.Application.Abstractions.Persistence;

/// <summary>
/// Lee el perfil del paciente autenticado, con los datos que necesita para editarlo.
/// </summary>
internal interface IMyPatientProfileReader
{
    /// <summary>
    /// Perfil del paciente de esa cuenta.
    /// </summary>
    /// <param name="userId">Id del usuario autenticado.</param>
    /// <param name="cancellationToken">Token de cancelación.</param>
    /// <returns>El perfil, o <c>null</c> si el usuario todavía no lo completó.</returns>
    Task<MyPatientProfileDto?> GetByUserIdAsync(int userId, CancellationToken cancellationToken);
}
