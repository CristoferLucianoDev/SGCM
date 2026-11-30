using Microsoft.EntityFrameworkCore;
using SGCM.Data.Application.Abstractions.Persistence;

namespace SGCM.Data.Infrastructure.Persistence.Readers;

/// <summary>
/// Implementación de <see cref="IAppointmentPatientNameReader"/> con una consulta directa a
/// <c>scheduling.appointment</c> y <c>people.patient</c>.
/// </summary>
internal sealed class AppointmentPatientNameReader(AppDbContext context) : IAppointmentPatientNameReader
{
    public async Task<IReadOnlyDictionary<int, string>> GetPatientNamesAsync(
        IReadOnlyCollection<int> appointmentIds, CancellationToken cancellationToken)
    {
        if (appointmentIds.Count == 0) return new Dictionary<int, string>();

        // Npgsql solo mapea int[] a un arreglo de PostgreSQL, no una colección de solo lectura.
        var ids = appointmentIds.ToArray();
        var rows = await context.Database.SqlQuery<PatientNameRow>($"""
            SELECT appointment.id, patient.first_name, patient.last_name
            FROM scheduling.appointment appointment
            JOIN people.patient patient ON patient.id = appointment.patient_id
            WHERE appointment.id = ANY({ids})
            """).ToListAsync(cancellationToken);

        return rows.ToDictionary(row => row.Id, row => $"{row.FirstName.Trim()} {row.LastName.Trim()}");
    }
}

/// <summary>Fila de la consulta; los nombres siguen la convención snake_case de las columnas.</summary>
internal sealed record PatientNameRow(int Id, string FirstName, string LastName);
