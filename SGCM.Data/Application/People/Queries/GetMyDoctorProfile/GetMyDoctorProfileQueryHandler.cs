using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.People.Doctors;

namespace SGCM.Data.Application.People.Queries.GetMyDoctorProfile;

/// <summary>
/// Devuelve el perfil del médico autenticado. El médico sale siempre de <see cref="ICurrentUser"/>,
/// así que nunca se lee el perfil de otro.
/// </summary>
internal sealed class GetMyDoctorProfileQueryHandler(
    ICurrentUser currentUser,
    IMyDoctorProfileReader reader) : IQueryHandler<GetMyDoctorProfileQuery, MyDoctorProfileDto>
{
    public async Task<Result<MyDoctorProfileDto>> HandleAsync(
        GetMyDoctorProfileQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var profile = await reader.GetByUserIdAsync(currentUser.UserId, cancellationToken);

        return profile is null ? DoctorErrors.NotFound : Result<MyDoctorProfileDto>.Success(profile);
    }
}
