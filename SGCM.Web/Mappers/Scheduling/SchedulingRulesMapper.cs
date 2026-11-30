using SGCM.Data.Application.Scheduling.Queries.GetSchedulingRules;
using SGCM.Web.Contracts.Scheduling;

namespace SGCM.Web.Mappers.Scheduling;

/// <summary>Convierte las reglas de la agenda al contrato HTTP.</summary>
public static class SchedulingRulesMapper
{
    /// <exception cref="ArgumentNullException">Si <paramref name="rules"/> es nulo.</exception>
    public static SchedulingRulesResponse ToResponse(this SchedulingRulesDto rules)
    {
        ArgumentNullException.ThrowIfNull(rules);

        return new SchedulingRulesResponse(
            rules.AppointmentDurationHours, rules.MinimumBlockDurationHours, rules.MinimumBookingLeadDays,
            rules.BookingHorizonDays, rules.PatientCancellationDeadlineHours, rules.PatientRescheduleDeadlineHours);
    }
}
