using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.People.Commands.CompletePatientProfile;
using SGCM.Data.Application.People.Commands.UpdatePatientProfile;
using SGCM.Data.Application.People.Queries.GetMyPatientProfile;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Identity;
using SGCM.Web.Contracts.People;
using SGCM.Web.Mappers.Identity;
using SGCM.Web.Mappers.People;

namespace SGCM.Web.Api.Controllers.People;

[Route("api/patients")]
public sealed class PatientsController : ApiControllerBase
{
    /// <summary>
    /// Crea el perfil del paciente autenticado y devuelve tokens nuevos, ya sin paso pendiente.
    /// </summary>
    /// <remarks>
    /// Es el único endpoint que admite el paso pendiente PatientProfile.
    /// 400 si un dato no es válido o el proveedor de seguros no existe o está inactivo.
    /// 409 si el paciente ya tiene perfil.
    /// X-SGCM-Session con el valor cookie (sin distinguir mayúsculas y con espacios exteriores)
    /// activa el modo cookie: el refresh token se escribe en la cookie sgcm_refresh y se omite del
    /// cuerpo. Ausente conserva la respuesta de siempre; valores vacíos, desconocidos o múltiples
    /// responden 400 antes del comando.
    /// </remarks>
    [HttpPost("profile")]
    [Authorize(Roles = nameof(UserRole.Patient))]
    [AllowPendingStep(PendingStep.PatientProfile)]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CompleteProfile(
        CompletePatientProfileRequest request,
        [FromServices] ICommandHandler<CompletePatientProfileCommand, SessionTokens> handler,
        CancellationToken cancellationToken)
    {
        var mode = RefreshTokenCookie.ReadMode(Request);
        if (mode.IsFailure) return ErrorResult(mode.Error);

        var userAgent = Request.Headers.UserAgent.ToString();
        var deviceName = string.IsNullOrEmpty(userAgent) ? null : userAgent;
        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();

        var result = await handler.HandleAsync(request.ToCommand(deviceName, ipAddress), cancellationToken);

        if (result.IsFailure) return ErrorResult(result.Error);

        if (mode.Value) RefreshTokenCookie.Write(Response, result.Value);
        return Ok(result.Value.ToResponse(cookieMode: mode.Value));
    }

    /// <summary>
    /// Devuelve el perfil del paciente autenticado, con los datos que puede editar.
    /// </summary>
    /// <remarks>
    /// Solo para pacientes. Trabaja siempre sobre su propio perfil, que sale de la sesión. La respuesta lleva datos
    /// personales, así que no se guarda en ninguna caché.
    /// 404 responde Patient.ProfileNotFound si todavía no completó su perfil.
    /// </remarks>
    [HttpGet("me")]
    [Authorize(Roles = nameof(UserRole.Patient))]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(MyPatientProfileResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetMyProfile(
        [FromServices] IQueryHandler<GetMyPatientProfileQuery, MyPatientProfileDto> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new GetMyPatientProfileQuery(), cancellationToken);

        return result.IsSuccess ? Ok(result.Value.ToResponse()) : ErrorResult(result.Error);
    }

    /// <summary>
    /// Actualiza el teléfono, la dirección, el contacto de emergencia y el seguro del paciente
    /// autenticado. Trabaja siempre sobre su propio perfil.
    /// </summary>
    /// <remarks>
    /// Reemplaza los datos editables: un campo opcional en null lo quita, e InsuranceProviderId
    /// en null quita el seguro. El proveedor se valida como activo solo cuando cambia.
    /// 400 si un dato no es válido; 404 si el paciente todavía no completó su perfil.
    /// </remarks>
    [HttpPut("me")]
    [Authorize(Roles = nameof(UserRole.Patient))]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateMyProfile(
        UpdatePatientProfileRequest request,
        [FromServices] ICommandHandler<UpdatePatientProfileCommand, Unit> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request.ToCommand(), cancellationToken);

        return result.IsSuccess ? NoContent() : ErrorResult(result.Error);
    }
}
