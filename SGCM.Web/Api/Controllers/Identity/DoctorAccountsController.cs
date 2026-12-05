using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Identity.Commands.CreateAutomaticDoctorAccount;
using SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Web.Api.Infrastructure;
using SGCM.Web.Contracts.Identity;
using SGCM.Web.Mappers.Identity;

namespace SGCM.Web.Api.Controllers.Identity;

/// <summary>
/// Alta de cuentas de médico por el administrador. Las cuentas nacen con el correo confirmado y con
/// cambio obligatorio de contraseña en el primer acceso.
/// </summary>
[Route("api/doctor-accounts")]
[Authorize(Roles = nameof(UserRole.Administrator))]
public sealed class DoctorAccountsController : ApiControllerBase
{
    /// <summary>
    /// Crea la cuenta del siguiente médico automático: correo medicoN@sgcm.com.do y contraseña
    /// temporal sgcm#NNNN, donde N sigue al último número existente.
    /// </summary>
    /// <remarks>La respuesta lleva la contraseña temporal, que no se vuelve a mostrar.</remarks>
    [HttpPost("automatic")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(DoctorAccountResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateAutomatic(
        [FromServices] ICommandHandler<CreateAutomaticDoctorAccountCommand, CreateDoctorAccountResult> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(new CreateAutomaticDoctorAccountCommand(), cancellationToken);

        return result.IsSuccess
            ? StatusCode(StatusCodes.Status201Created, result.Value.ToResponse())
            : ErrorResult(result.Error);
    }

    /// <summary>
    /// Crea la cuenta de un médico con el correo indicado y una contraseña temporal aleatoria.
    /// </summary>
    /// <remarks>La respuesta lleva la contraseña temporal, que no se vuelve a mostrar.</remarks>
    [HttpPost("manual")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(typeof(DoctorAccountResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateManual(
        CreateDoctorAccountRequest request,
        [FromServices] ICommandHandler<CreateDoctorAccountCommand, CreateDoctorAccountResult> handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request.ToCommand(), cancellationToken);

        return result.IsSuccess
            ? StatusCode(StatusCodes.Status201Created, result.Value.ToResponse())
            : ErrorResult(result.Error);
    }
}
