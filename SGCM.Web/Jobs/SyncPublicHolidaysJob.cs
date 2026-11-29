using Microsoft.Extensions.Options;
using SGCM.Data.Application.Scheduling.Commands.SyncPublicHolidays;
using ILogger = Serilog.ILogger;

namespace SGCM.Web.Jobs;

public sealed class SyncPublicHolidaysJob(
    IServiceScopeFactory scopeFactory,
    IOptions<WorkerOptions> options,
    ILogger logger) : RecurringJob<SyncPublicHolidaysCommand>(scopeFactory, options, logger)
{
    protected override TimeSpan GetInterval(WorkerIntervalsOptions intervals) => intervals.SyncPublicHolidays;
}
