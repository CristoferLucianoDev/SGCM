using Microsoft.EntityFrameworkCore;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.People.Queries.GetMyPatientProfile;

namespace SGCM.Data.Infrastructure.Persistence.Readers;

/// <summary>
/// Implementación de <see cref="IMyPatientProfileReader"/> con una consulta de solo lectura sobre
/// <c>people.patient</c>, la cuenta y el proveedor de seguros.
/// </summary>
internal sealed class MyPatientProfileReader(AppDbContext context) : IMyPatientProfileReader
{
    public async Task<MyPatientProfileDto?> GetByUserIdAsync(int userId, CancellationToken cancellationToken)
    {
        // El proveedor se une aunque esté inactivo: el paciente conserva el seguro que ya tenía.
        var row = await context.Database.SqlQuery<PatientRow>($"""
            SELECT account.email, patient.first_name, patient.last_name, patient.birth_date, patient.phone_number,
                   patient.address, patient.emergency_contact_name, patient.emergency_contact_phone,
                   patient.insurance_provider_id, provider.name AS insurance_provider_name, patient.policy_number
            FROM people.patient patient
            JOIN app."user" account ON account.id = patient.user_id
            LEFT JOIN people.insurance_provider provider ON provider.id = patient.insurance_provider_id
            WHERE patient.user_id = {userId}
            """).SingleOrDefaultAsync(cancellationToken);

        return row is null ? null : new MyPatientProfileDto(
            row.Email, row.FirstName, row.LastName, row.BirthDate, row.PhoneNumber, row.Address,
            row.EmergencyContactName, row.EmergencyContactPhone,
            row.InsuranceProviderId is { } id && row.InsuranceProviderName is { } name
                ? new MyPatientProfileDto.InsuranceProviderReference(id, name)
                : null,
            row.PolicyNumber);
    }

    // first_name, last_name y phone_number de people.patient son NOT NULL en la base y el dominio los recorta al
    // guardar, así que se leen tal cual. Address y los datos de contacto y póliza son NULL en la tabla.
    private sealed record PatientRow(
        string Email,
        string FirstName,
        string LastName,
        DateOnly BirthDate,
        string PhoneNumber,
        string? Address,
        string? EmergencyContactName,
        string? EmergencyContactPhone,
        int? InsuranceProviderId,
        string? InsuranceProviderName,
        string? PolicyNumber);
}
