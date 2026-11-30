using Microsoft.Extensions.Options;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Domain.Common;

namespace SGCM.Data.Application.Scheduling.Queries.GetSchedulingRules;

/// <summary>Devuelve las reglas de la agenda tal como están en <see cref="SchedulingOptions"/>.</summary>
internal sealed class GetSchedulingRulesQueryHandler(IOptions<SchedulingOptions> options)
    : IQueryHandler<GetSchedulingRulesQuery, SchedulingRulesDto>
{
    /// <summary>Lee la configuración vigente; no consulta la base ni usa datos del usuario.</summary>
    public Task<Result<SchedulingRulesDto>> HandleAsync(GetSchedulingRulesQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var rules = options.Value;

        return Task.FromResult(Result<SchedulingRulesDto>.Success(new SchedulingRulesDto(
            rules.AppointmentDurationHours,
            rules.MinimumBlockDurationHours,
            rules.MinimumBookingLeadDays,
            rules.BookingHorizonDays,
            rules.PatientCancellationDeadlineHours,
            rules.PatientRescheduleDeadlineHours)));
    }
}
