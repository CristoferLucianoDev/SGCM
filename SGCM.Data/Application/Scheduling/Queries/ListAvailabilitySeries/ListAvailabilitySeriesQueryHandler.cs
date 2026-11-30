using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.People.Doctors;

namespace SGCM.Data.Application.Scheduling.Queries.ListAvailabilitySeries;

/// <summary>
/// Lista las series propias del médico autenticado, activas e inactivas, ordenadas por fecha de inicio y luego por id.
/// </summary>
internal sealed class ListAvailabilitySeriesQueryHandler(
    ICurrentUser currentUser,
    IActiveDoctorReader doctorReader,
    IAvailabilitySeriesListReader reader) : IQueryHandler<ListAvailabilitySeriesQuery, IReadOnlyList<AvailabilitySeriesDto>>
{
    /// <summary>Devuelve las series del médico de la sesión.</summary>
    /// <returns>Las series, o <see cref="DoctorErrors.NotFound"/> si la sesión no es de un médico con perfil activo.</returns>
    public async Task<Result<IReadOnlyList<AvailabilitySeriesDto>>> HandleAsync(
        ListAvailabilitySeriesQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!currentUser.IsAuthenticated || !currentUser.IsInRole(UserRole.Doctor)) return DoctorErrors.NotFound;
        var doctorId = await doctorReader.FindActiveDoctorIdByUserIdAsync(currentUser.UserId, cancellationToken);
        if (doctorId is null) return DoctorErrors.NotFound;

        return Result<IReadOnlyList<AvailabilitySeriesDto>>.Success(
            await reader.ListByDoctorAsync(doctorId.Value, cancellationToken));
    }
}
