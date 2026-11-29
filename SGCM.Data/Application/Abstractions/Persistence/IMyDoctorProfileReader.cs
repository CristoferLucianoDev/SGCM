using SGCM.Data.Application.People.Queries.GetMyDoctorProfile;

namespace SGCM.Data.Application.Abstractions.Persistence;

/// <summary>
/// Lee el perfil del médico autenticado, con los datos que puede editar.
/// </summary>
internal interface IMyDoctorProfileReader
{
    /// <summary>
    /// Perfil del médico de esa cuenta. No exige que el médico esté activo: es su propio perfil.
    /// </summary>
    /// <param name="userId">Id del usuario autenticado.</param>
    /// <param name="cancellationToken">Token de cancelación.</param>
    /// <returns>El perfil, o <c>null</c> si el usuario todavía no lo completó.</returns>
    Task<MyDoctorProfileDto?> GetByUserIdAsync(int userId, CancellationToken cancellationToken);
}
