using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.People.Patients;

namespace SGCM.Data.Application.People.Queries.GetMyPatientProfile;

/// <summary>
/// Devuelve el perfil del paciente autenticado. El paciente sale siempre de <see cref="ICurrentUser"/>,
/// así que nunca se lee el perfil de otro.
/// </summary>
internal sealed class GetMyPatientProfileQueryHandler(
    ICurrentUser currentUser,
    IMyPatientProfileReader reader) : IQueryHandler<GetMyPatientProfileQuery, MyPatientProfileDto>
{
    public async Task<Result<MyPatientProfileDto>> HandleAsync(
        GetMyPatientProfileQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var profile = await reader.GetByUserIdAsync(currentUser.UserId, cancellationToken);

        return profile is null ? PatientErrors.ProfileNotFound : Result<MyPatientProfileDto>.Success(profile);
    }
}
