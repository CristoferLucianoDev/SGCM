namespace SGCM.Web.Contracts.Identity;

/// <summary>
/// Correo con el que el administrador da de alta a un médico en la modalidad manual.
/// </summary>
public sealed record CreateDoctorAccountRequest(string Email);
