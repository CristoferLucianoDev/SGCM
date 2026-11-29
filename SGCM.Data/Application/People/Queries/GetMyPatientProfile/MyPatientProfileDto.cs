namespace SGCM.Data.Application.People.Queries.GetMyPatientProfile;

/// <summary>
/// Perfil del paciente autenticado para editarlo.
/// </summary>
/// <param name="Email">Correo de la cuenta.</param>
/// <param name="FirstName">Nombre.</param>
/// <param name="LastName">Apellido.</param>
/// <param name="BirthDate">Fecha de nacimiento.</param>
/// <param name="PhoneNumber">Teléfono.</param>
/// <param name="Address">Dirección, si la dio.</param>
/// <param name="EmergencyContactName">Nombre del contacto de emergencia, si lo dio.</param>
/// <param name="EmergencyContactPhone">Teléfono del contacto de emergencia, si lo dio.</param>
/// <param name="InsuranceProvider">Proveedor de seguros, o <c>null</c> si no tiene.</param>
/// <param name="PolicyNumber">Número de póliza, si tiene seguro.</param>
public sealed record MyPatientProfileDto(
    string Email,
    string FirstName,
    string LastName,
    DateOnly BirthDate,
    string PhoneNumber,
    string? Address,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    MyPatientProfileDto.InsuranceProviderReference? InsuranceProvider,
    string? PolicyNumber)
{
    /// <summary>Proveedor de seguros del paciente.</summary>
    public sealed record InsuranceProviderReference(int Id, string Name);
}
