using SGCM.Data.Application.Identity.Commands.CreateDoctorAccount;
using SGCM.Web.Contracts.Identity;

namespace SGCM.Web.Mappers.Identity;

public static class DoctorAccountMapper
{
    public static CreateDoctorAccountCommand ToCommand(this CreateDoctorAccountRequest request) => new(request.Email);

    public static DoctorAccountResponse ToResponse(this CreateDoctorAccountResult result) =>
        new(result.UserId, result.Email, result.TemporaryPassword);
}
