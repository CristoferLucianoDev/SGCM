using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using Shouldly;
using SGCM.Data.Application.Abstractions.Messaging;
using SGCM.Data.Application.Identity.Commands.CreateAutomaticDoctorAccount;
using SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Web.Api.Controllers.Identity;
using SGCM.Web.Contracts.Identity;

namespace SGCM.Test.Unit.Web;

public sealed class DoctorAccountsControllerTests
{
    private readonly ICommandHandler<CreateAutomaticDoctorAccountCommand, CreateDoctorAccountResult> _automatic =
        Substitute.For<ICommandHandler<CreateAutomaticDoctorAccountCommand, CreateDoctorAccountResult>>();
    private readonly ICommandHandler<CreateDoctorAccountCommand, CreateDoctorAccountResult> _manual =
        Substitute.For<ICommandHandler<CreateDoctorAccountCommand, CreateDoctorAccountResult>>();

    [Fact]
    public void El_controlador_solo_admite_al_administrador()
    {
        var controller = typeof(DoctorAccountsController);

        controller.GetCustomAttribute<RouteAttribute>()!.Template.ShouldBe("api/doctor-accounts");
        controller.GetCustomAttribute<AuthorizeAttribute>()!.Roles.ShouldBe(nameof(UserRole.Administrator));
        controller.GetCustomAttributes<AllowAnonymousAttribute>().ShouldBeEmpty();
        foreach (var method in controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
        {
            method.GetCustomAttributes<AllowAnonymousAttribute>().ShouldBeEmpty();
            method.GetCustomAttribute<ResponseCacheAttribute>()!.NoStore.ShouldBeTrue();
        }
    }

    [Fact]
    public async Task La_alta_automatica_responde_201_con_la_cuenta_y_su_contrasena()
    {
        using var cancellation = new CancellationTokenSource();
        _automatic.HandleAsync(new CreateAutomaticDoctorAccountCommand(), cancellation.Token)
            .Returns(new CreateDoctorAccountResult(7, "medico3@sgcm.com.do", "sgcm#0003"));

        var result = await new DoctorAccountsController().CreateAutomatic(_automatic, cancellation.Token);

        var response = result.ShouldBeOfType<ObjectResult>();
        response.StatusCode.ShouldBe(201);
        response.Value.ShouldBe(new DoctorAccountResponse(7, "medico3@sgcm.com.do", "sgcm#0003"));
    }

    [Fact]
    public async Task La_alta_manual_pasa_el_correo_al_handler_y_responde_201()
    {
        using var cancellation = new CancellationTokenSource();
        _manual.HandleAsync(new CreateDoctorAccountCommand("ana@clinica.com"), cancellation.Token)
            .Returns(new CreateDoctorAccountResult(9, "ana@clinica.com", "Kq7#mPz2vXr9"));

        var result = await new DoctorAccountsController()
            .CreateManual(new CreateDoctorAccountRequest("ana@clinica.com"), _manual, cancellation.Token);

        var response = result.ShouldBeOfType<ObjectResult>();
        response.StatusCode.ShouldBe(201);
        response.Value.ShouldBe(new DoctorAccountResponse(9, "ana@clinica.com", "Kq7#mPz2vXr9"));
    }

    [Fact]
    public async Task La_alta_manual_con_un_correo_existente_responde_409_con_el_codigo_del_error()
    {
        _manual.HandleAsync(Arg.Any<CreateDoctorAccountCommand>(), Arg.Any<CancellationToken>())
            .Returns(Result<CreateDoctorAccountResult>.Failure(UserErrors.EmailAlreadyInUse));

        var result = await new DoctorAccountsController()
            .CreateManual(new CreateDoctorAccountRequest("ana@clinica.com"), _manual, CancellationToken.None);

        var response = result.ShouldBeOfType<ObjectResult>();
        response.StatusCode.ShouldBe(409);
        response.Value.ShouldBeOfType<ProblemDetails>().Extensions["code"].ShouldBe(UserErrors.EmailAlreadyInUse.Code);
    }

    [Fact]
    public void La_respuesta_oculta_la_contrasena_en_ToString()
    {
        new DoctorAccountResponse(1, "medico1@sgcm.com.do", "sgcm#0001").ToString().ShouldNotContain("sgcm#0001");
    }
}
