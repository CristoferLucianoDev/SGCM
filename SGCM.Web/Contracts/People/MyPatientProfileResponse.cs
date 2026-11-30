using System.Text.Json.Serialization;

namespace SGCM.Web.Contracts.People;

/// <summary>
/// Perfil del paciente autenticado para editarlo. Los datos opcionales que no tiene se serializan como <c>null</c>.
/// </summary>
/// <param name="Email">Correo de la cuenta.</param>
/// <param name="FirstName">Nombre.</param>
/// <param name="LastName">Apellido.</param>
/// <param name="BirthDate">Fecha de nacimiento.</param>
/// <param name="PhoneNumber">Teléfono.</param>
/// <param name="Address">Dirección.</param>
/// <param name="EmergencyContactName">Nombre del contacto de emergencia.</param>
/// <param name="EmergencyContactPhone">Teléfono del contacto de emergencia.</param>
/// <param name="InsuranceProvider">Proveedor de seguros, o <c>null</c> si no tiene.</param>
/// <param name="PolicyNumber">Número de póliza.</param>
public sealed record MyPatientProfileResponse(
    [property: JsonRequired] string Email,
    [property: JsonRequired] string FirstName,
    [property: JsonRequired] string LastName,
    [property: JsonRequired] DateOnly BirthDate,
    [property: JsonRequired] string PhoneNumber,
    string? Address,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    MyPatientProfileResponse.MyPatientProfileInsuranceProvider? InsuranceProvider,
    string? PolicyNumber)
{
    /// <summary>Proveedor de seguros del paciente.</summary>
    public sealed record MyPatientProfileInsuranceProvider([property: JsonRequired] int Id, [property: JsonRequired] string Name);
}
