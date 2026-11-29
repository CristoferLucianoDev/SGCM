using Microsoft.EntityFrameworkCore;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.People.Queries.GetMyDoctorProfile;

namespace SGCM.Data.Infrastructure.Persistence.Readers;

/// <summary>
/// Implementación de <see cref="IMyDoctorProfileReader"/> con consultas de solo lectura sobre
/// <c>people.doctor</c>, la cuenta, el catálogo geográfico y las especialidades. Lee las tablas y no el
/// directorio público, porque este solo incluye médicos activos y el médico siempre debe ver su perfil.
/// </summary>
internal sealed class MyDoctorProfileReader(AppDbContext context) : IMyDoctorProfileReader
{
    public async Task<MyDoctorProfileDto?> GetByUserIdAsync(int userId, CancellationToken cancellationToken)
    {
        var row = await context.Database.SqlQuery<DoctorRow>($"""
            SELECT doctor.id, account.email, doctor.first_name, doctor.last_name, doctor.license_number,
                   doctor.phone_number, doctor.province_id, province.name AS province_name,
                   doctor.municipality_id, municipality.name AS municipality_name, doctor.address_line,
                   doctor.consultation_fee, doctor.years_of_experience, doctor.biography
            FROM people.doctor doctor
            JOIN app."user" account ON account.id = doctor.user_id
            JOIN people.province province ON province.id = doctor.province_id
            JOIN people.municipality municipality ON municipality.id = doctor.municipality_id
            WHERE doctor.user_id = {userId}
            """).SingleOrDefaultAsync(cancellationToken);
        if (row is null) return null;

        var specialties = await context.Database.SqlQuery<SpecialtyRow>($"""
            SELECT specialty.id, specialty.name, specialty.is_active
            FROM people.doctor_specialty link
            JOIN people.specialty specialty ON specialty.id = link.specialty_id
            WHERE link.doctor_id = {row.Id}
            ORDER BY specialty.name, specialty.id
            """).ToListAsync(cancellationToken);

        return new MyDoctorProfileDto(
            row.Email, row.FirstName, row.LastName, row.LicenseNumber, row.PhoneNumber,
            new MyDoctorProfileDto.Reference(row.ProvinceId, row.ProvinceName),
            new MyDoctorProfileDto.Reference(row.MunicipalityId, row.MunicipalityName),
            row.AddressLine, row.ConsultationFee, row.YearsOfExperience, row.Biography,
            specialties.Select(item => new MyDoctorProfileDto.SpecialtyItem(item.Id, item.Name, item.IsActive)).ToArray());
    }

    // Todas las columnas de people.doctor y de people.province, people.municipality y app."user" que se leen
    // son NOT NULL, y el dominio recorta nombres y teléfono al guardar; por eso no hay Trim ni tipos anulables.
    private sealed record DoctorRow(
        int Id,
        string Email,
        string FirstName,
        string LastName,
        string LicenseNumber,
        string PhoneNumber,
        int ProvinceId,
        string ProvinceName,
        int MunicipalityId,
        string MunicipalityName,
        string AddressLine,
        decimal ConsultationFee,
        int YearsOfExperience,
        string Biography);

    private sealed record SpecialtyRow(int Id, string Name, bool IsActive);
}
