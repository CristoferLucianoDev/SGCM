using System.Text.Json.Serialization;

namespace SGCM.Web.Contracts.People;

/// <summary>
/// Perfil del médico autenticado con los datos que puede editar.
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
/// <param name="Specialties">Especialidades con su estado en el catálogo.</param>
public sealed record MyDoctorProfileResponse(
    [property: JsonRequired] string Email,
    [property: JsonRequired] string FirstName,
    [property: JsonRequired] string LastName,
    [property: JsonRequired] string LicenseNumber,
    [property: JsonRequired] string PhoneNumber,
    [property: JsonRequired] MyDoctorProfileResponse.MyDoctorProfileCatalogItem Province,
    [property: JsonRequired] MyDoctorProfileResponse.MyDoctorProfileCatalogItem Municipality,
    [property: JsonRequired] string AddressLine,
    [property: JsonRequired] decimal ConsultationFee,
    [property: JsonRequired] int YearsOfExperience,
    [property: JsonRequired] string Biography,
    [property: JsonRequired] IReadOnlyList<MyDoctorProfileResponse.MyDoctorProfileSpecialty> Specialties)
{
    /// <summary>Elemento de catálogo con su id y nombre.</summary>
    public sealed record MyDoctorProfileCatalogItem([property: JsonRequired] int Id, [property: JsonRequired] string Name);

    /// <summary>Especialidad del médico y si sigue activa en el catálogo.</summary>
    public sealed record MyDoctorProfileSpecialty(
        [property: JsonRequired] int Id, [property: JsonRequired] string Name, [property: JsonRequired] bool IsActive);
}
