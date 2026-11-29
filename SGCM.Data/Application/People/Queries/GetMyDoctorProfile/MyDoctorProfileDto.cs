namespace SGCM.Data.Application.People.Queries.GetMyDoctorProfile;

/// <summary>
/// Perfil del médico autenticado, con los datos que puede editar.
/// </summary>
/// <param name="Email">Correo de la cuenta.</param>
/// <param name="FirstName">Nombre.</param>
/// <param name="LastName">Apellido.</param>
/// <param name="LicenseNumber">Número de licencia.</param>
/// <param name="PhoneNumber">Teléfono.</param>
/// <param name="Province">Provincia del consultorio.</param>
/// <param name="Municipality">Municipio del consultorio.</param>
/// <param name="AddressLine">Dirección del consultorio.</param>
/// <param name="ConsultationFee">Tarifa de consulta.</param>
/// <param name="YearsOfExperience">Años de experiencia.</param>
/// <param name="Biography">Biografía.</param>
/// <param name="Specialties">Especialidades, ordenadas por nombre, con su estado.</param>
public sealed record MyDoctorProfileDto(
    string Email,
    string FirstName,
    string LastName,
    string LicenseNumber,
    string PhoneNumber,
    MyDoctorProfileDto.Reference Province,
    MyDoctorProfileDto.Reference Municipality,
    string AddressLine,
    decimal ConsultationFee,
    int YearsOfExperience,
    string Biography,
    IReadOnlyList<MyDoctorProfileDto.SpecialtyItem> Specialties)
{
    /// <summary>Elemento de catálogo con su id y nombre.</summary>
    public sealed record Reference(int Id, string Name);

    /// <summary>Especialidad del médico y si sigue activa en el catálogo.</summary>
    public sealed record SpecialtyItem(int Id, string Name, bool IsActive);
}
