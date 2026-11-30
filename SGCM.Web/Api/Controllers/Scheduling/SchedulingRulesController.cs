using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Scheduling.Queries.GetSchedulingRules;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Scheduling;
using SGCM.Web.Mappers.Scheduling;

namespace SGCM.Web.Api.Controllers.Scheduling;

[Route("api/scheduling/rules")]
public sealed class SchedulingRulesController : ApiControllerBase
{
    /// <summary>Segundos que una caché compartida puede conservar las reglas: cambian solo al reconfigurar el servidor.</summary>
    private const int CacheSeconds = 300;

    /// <summary>Reglas de la agenda: duraciones, anticipación, horizonte y plazos del paciente.</summary>
    /// <remarks>Público y de solo lectura; sale de la configuración y no lleva datos personales.</remarks>
    [HttpGet]
    [AllowAnonymous]
    [ResponseCache(Duration = CacheSeconds, Location = ResponseCacheLocation.Any)]
    [ProducesResponseType(typeof(SchedulingRulesResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(
        [FromServices] IQueryHandler<GetSchedulingRulesQuery, SchedulingRulesDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetSchedulingRulesQuery(), cancellationToken);

        return result.IsSuccess ? Ok(result.Value.ToResponse()) : ErrorResult(result.Error);
    }
}
