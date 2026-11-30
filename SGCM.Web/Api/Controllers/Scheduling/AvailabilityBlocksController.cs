using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Scheduling.Commands.CloseAvailabilityBlock;
using SGCM.Data.Application.Scheduling.Commands.CreateAvailabilityBlock;
using SGCM.Data.Application.Scheduling.Commands.RescheduleAvailabilityBlock;
using SGCM.Data.Application.Scheduling.Queries.GetAffectedAppointments;
using SGCM.Data.Application.Scheduling.Queries.GetAvailabilityBlocks;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Scheduling;
using SGCM.Web.Mappers.Scheduling;

namespace SGCM.Web.Api.Controllers.Scheduling;

[Route("api/doctors/me/availability-blocks")]
public sealed class AvailabilityBlocksController : ApiControllerBase
{
    /// <summary>Crea un bloque suelto, sin serie, para el médico autenticado.</summary>
    /// <remarks>
    /// El médico sale de la sesión, así que solo crea bloques propios. Se rechaza si empieza en el pasado,
    /// si una hora no está en punto, si no cumple la duración mínima o si se traslapa con otro de sus bloques.
    /// </remarks>
    [HttpPost]
    [Authorize(Roles = nameof(UserRole.Doctor))]
    [ProducesResponseType(typeof(CreateAvailabilityBlockResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(
        CreateAvailabilityBlockRequest request,
        [FromServices] ICommandHandler<CreateAvailabilityBlockCommand, int> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request.ToCommand(), cancellationToken);

        return result.IsSuccess
            ? StatusCode(StatusCodes.Status201Created, new CreateAvailabilityBlockResponse(result.Value))
            : ErrorResult(result.Error);
    }

    /// <summary>Avisa cuántas citas se cancelarían al cerrar o reprogramar un bloque propio, antes de confirmar.</summary>
    /// <remarks>
    /// Sin <c>startsAt</c> ni <c>endsAt</c> evalúa el cierre del bloque; con los dos, la reprogramación a ese horario.
    /// Indica si el motivo es obligatorio y, si alguna cita empieza pronto, la advertencia con las palabras mínimas, y
    /// lista las citas que se cancelarían con el nombre del paciente; por eso la respuesta no se guarda en ninguna caché.
    /// Un bloque de otro médico responde 404.
    /// </remarks>
    [HttpGet("{blockId:int}/affected-appointments")]
    [Authorize(Roles = nameof(UserRole.Doctor))]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(AffectedAppointmentsResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAffectedAppointments(
        [FromRoute] int blockId,
        [FromQuery] DateTimeOffset? startsAt,
        [FromQuery] DateTimeOffset? endsAt,
        [FromServices] IQueryHandler<GetAffectedAppointmentsQuery, AffectedAppointmentsDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetAffectedAppointmentsQuery(blockId, startsAt, endsAt), cancellationToken);

        return result.IsSuccess ? Ok(result.Value.ToResponse()) : ErrorResult(result.Error);
    }

    /// <summary>Cierra un bloque propio en cualquier semana, incluida la actual; deja de ofrecer horarios de inmediato.</summary>
    /// <remarks>
    /// Si el bloque tiene citas activas, el motivo es obligatorio: las citas se cancelan con ese motivo y cada paciente
    /// recibe un correo con su cita y el motivo. Si alguna cita empieza en menos de 6 horas, el motivo debe tener al
    /// menos 30 palabras. Antes de confirmar, la web puede consultar <c>affected-appointments</c>. Un bloque de otro
    /// médico responde 404.
    /// </remarks>
    [HttpPost("{blockId:int}/close")]
    [Authorize(Roles = nameof(UserRole.Doctor))]
    [ProducesResponseType(typeof(CloseAvailabilityBlockResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Close(
        [FromRoute] int blockId,
        CloseAvailabilityBlockRequest request,
        [FromServices] ICommandHandler<CloseAvailabilityBlockCommand, ClosedAvailabilityBlockDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request.ToCommand(blockId), cancellationToken);

        return result.IsSuccess ? Ok(result.Value.ToResponse()) : ErrorResult(result.Error);
    }

    /// <summary>Cambia el horario de un bloque propio.</summary>
    /// <remarks>
    /// Un bloque de la semana actual no se reprograma: el error indica que solo se puede cerrar. Los de la semana
    /// siguiente solo se reprograman de lunes a miércoles, y los de semanas posteriores en cualquier momento. El
    /// horario nuevo no puede traslaparse con otro bloque del médico. Si quedan citas activas fuera del horario nuevo,
    /// el motivo es obligatorio y extendido si alguna empieza en menos de 6 horas; antes de confirmar, la web puede
    /// consultar <c>affected-appointments</c> con el horario nuevo. Un bloque de una serie se edita solo ese día, sin
    /// cambiarlo de fecha, y editar la serie después no lo sobrescribe. Un bloque de otro médico responde 404.
    /// </remarks>
    [HttpPut("{blockId:int}")]
    [Authorize(Roles = nameof(UserRole.Doctor))]
    [ProducesResponseType(typeof(RescheduleAvailabilityBlockResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Reschedule(
        [FromRoute] int blockId,
        RescheduleAvailabilityBlockRequest request,
        [FromServices] ICommandHandler<RescheduleAvailabilityBlockCommand, RescheduledAvailabilityBlockDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request.ToCommand(blockId), cancellationToken);

        return result.IsSuccess ? Ok(result.Value.ToResponse()) : ErrorResult(result.Error);
    }

    /// <summary>Lista los bloques propios, abiertos y cerrados, entre dos fechas locales de la agenda.</summary>
    /// <remarks>
    /// Ambas fechas se incluyen y el rango abarca como máximo 31 días, así que cubre una semana completa. Cada bloque
    /// indica si es de una serie, si está abierto, si es una ocurrencia editada a mano y si hoy todavía puede
    /// reprogramarse según la regla de semanas.
    /// </remarks>
    [HttpGet]
    [Authorize(Roles = nameof(UserRole.Doctor))]
    [ProducesResponseType(typeof(AvailabilityBlocksResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> List(
        [FromQuery] DateOnly from,
        [FromQuery] DateOnly to,
        [FromServices] IQueryHandler<GetAvailabilityBlocksQuery, IReadOnlyList<AvailabilityBlockDto>> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetAvailabilityBlocksQuery(from, to), cancellationToken);

        return result.IsSuccess ? Ok(result.Value.ToResponse()) : ErrorResult(result.Error);
    }
}
