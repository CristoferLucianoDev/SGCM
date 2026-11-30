using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Common;
using SGCM.Data.Application.Scheduling;
using SGCM.Data.Application.Scheduling.Queries.GetDoctorAppointmentDetail;
using SGCM.Data.Application.Scheduling.Queries.GetDoctorSchedule;
using SGCM.Data.Domain.Scheduling;
using SGCM.Data.Domain.Scheduling.Appointments;

namespace SGCM.Data.Infrastructure.Persistence.Readers;

/// <summary>
/// Lee las citas del médico con la misma forma que la vista <c>scheduling.vw_doctor_schedule</c>, pero sobre la tabla,
/// porque la vista solo incluye las activas y las completadas también se consultan. Los filtros se componen con LINQ,
/// así que el conteo y la página comparten el mismo WHERE; sin estados en el filtro se devuelven solo las activas.
/// </summary>
internal sealed class DoctorScheduleReader(AppDbContext context, IOptions<SchedulingOptions> options) : IDoctorScheduleReader
{
    private static readonly AppointmentStatus[] ActiveStatuses = [AppointmentStatus.Pending, AppointmentStatus.Confirmed];

    private readonly BusinessCalendar _calendar = BusinessCalendar.ForTimeZone(options.Value.TimeZone);

    public async Task<PagedResult<DoctorScheduleItemDto>> ListAsync(
        int doctorId, DoctorScheduleFilter filter, int pageNumber, int pageSize, CancellationToken cancellationToken)
    {
        var filtered = ApplyFilters(Schedule(doctorId), filter);
        var totalCount = await filtered.CountAsync(cancellationToken);

        var ordered = filter.Sort == DoctorScheduleSort.Descending
            ? filtered.OrderByDescending(row => row.StartsAt).ThenByDescending(row => row.Id)
            : filtered.OrderBy(row => row.StartsAt).ThenBy(row => row.Id);
        var offset = checked((int)(((long)pageNumber - 1) * pageSize));
        var rows = await ordered.Skip(offset).Take(pageSize).ToListAsync(cancellationToken);

        return new PagedResult<DoctorScheduleItemDto>(rows.Select(ToDto).ToList(), pageNumber, pageSize, totalCount);
    }

    public async Task<IReadOnlyList<DoctorScheduleItemDto>> ListRangeAsync(
        int doctorId, DateOnly from, DateOnly to, CancellationToken cancellationToken)
    {
        var filter = new DoctorScheduleFilter([], from, to, null, DoctorScheduleSort.Ascending);
        var rows = await ApplyFilters(Schedule(doctorId), filter)
            .OrderBy(row => row.StartsAt).ThenBy(row => row.Id)
            .ToListAsync(cancellationToken);

        return rows.Select(ToDto).ToList();
    }

    public async Task<DoctorAppointmentDetailData?> GetDetailAsync(
        int doctorId, int appointmentId, CancellationToken cancellationToken)
    {
        // El correo del paciente no está en la vista; sale de su cuenta.
        var row = await context.Database.SqlQuery<DetailRow>($"""
            SELECT appointment.id, appointment.patient_id, patient.first_name AS patient_first_name,
                   patient.last_name AS patient_last_name, patient.phone_number AS patient_phone_number,
                   patient_user.email AS patient_email, appointment.specialty_id, specialty.name AS specialty_name,
                   appointment.starts_at, appointment.ends_at, appointment.status,
                   (appointment.status = 'confirmed' AND now() >= appointment.starts_at AND now() < appointment.ends_at)
                       AS is_in_progress,
                   appointment.reason_for_visit
            FROM scheduling.appointment appointment
            JOIN people.patient patient ON patient.id = appointment.patient_id
            JOIN app."user" patient_user ON patient_user.id = patient.user_id
            JOIN people.specialty specialty ON specialty.id = appointment.specialty_id
            WHERE appointment.id = {appointmentId} AND appointment.doctor_id = {doctorId}
            """).SingleOrDefaultAsync(cancellationToken);

        if (row is null) return null;

        var start = _calendar.ToLocal(row.StartsAt);
        var end = _calendar.ToLocal(row.EndsAt);

        return new DoctorAppointmentDetailData(
            row.Id,
            row.PatientId,
            $"{row.PatientFirstName.Trim()} {row.PatientLastName.Trim()}",
            row.PatientPhoneNumber,
            row.PatientEmail,
            row.SpecialtyId,
            row.SpecialtyName,
            row.StartsAt,
            row.EndsAt,
            DateOnly.FromDateTime(start.DateTime),
            TimeOnly.FromDateTime(start.DateTime),
            TimeOnly.FromDateTime(end.DateTime),
            Enum.Parse<AppointmentStatus>(row.Status, ignoreCase: true),
            row.IsInProgress,
            row.ReasonForVisit);
    }

    // Todos los estados: el filtro decide cuáles se devuelven. is_in_progress se calcula igual que en la vista.
    private IQueryable<ScheduleRow> Schedule(int doctorId) =>
        context.Database.SqlQuery<ScheduleRow>($"""
            SELECT appointment.id, appointment.doctor_id, appointment.patient_id,
                   patient.first_name AS patient_first_name, patient.last_name AS patient_last_name,
                   appointment.specialty_id, specialty.name AS specialty_name, appointment.starts_at,
                   appointment.ends_at, appointment.status,
                   (appointment.status = 'confirmed' AND now() >= appointment.starts_at AND now() < appointment.ends_at)
                       AS is_in_progress
            FROM scheduling.appointment appointment
            JOIN people.patient patient ON patient.id = appointment.patient_id
            JOIN people.specialty specialty ON specialty.id = appointment.specialty_id
            WHERE appointment.doctor_id = {doctorId}
            """);

    // El rango de fechas locales se convierte a UTC: [inicio de from, inicio del día siguiente a to).
    private IQueryable<ScheduleRow> ApplyFilters(IQueryable<ScheduleRow> query, DoctorScheduleFilter filter)
    {
        // Sin estados es la agenda: solo las citas activas.
        var statuses = filter.Statuses.Count > 0 ? filter.Statuses : ActiveStatuses;
        var stored = statuses.Select(status => status.ToString().ToLowerInvariant()).ToArray();
        query = query.Where(row => stored.Contains(row.Status));

        if (filter.From is { } from)
        {
            var lowerUtc = _calendar.ToUtc(from, TimeOnly.MinValue);
            query = query.Where(row => row.StartsAt >= lowerUtc);
        }

        if (filter.To is { } to)
        {
            var upperUtc = _calendar.ToUtc(to.AddDays(1), TimeOnly.MinValue);
            query = query.Where(row => row.StartsAt < upperUtc);
        }

        if (filter.PatientName is { } name)
        {
            // sp_text_normalize quita tildes y pasa a minúsculas, igual que la búsqueda de médicos.
            query = query.Where(row => PostgresFunctions.NormalizeText(row.PatientFirstName.Trim() + " " + row.PatientLastName.Trim())!
                .Contains(PostgresFunctions.NormalizeText(name)!));
        }

        return query;
    }

    private DoctorScheduleItemDto ToDto(ScheduleRow row)
    {
        var start = _calendar.ToLocal(row.StartsAt);
        var end = _calendar.ToLocal(row.EndsAt);

        return new DoctorScheduleItemDto(
            row.Id,
            row.PatientId,
            $"{row.PatientFirstName.Trim()} {row.PatientLastName.Trim()}",
            row.SpecialtyId,
            row.SpecialtyName,
            row.StartsAt,
            row.EndsAt,
            DateOnly.FromDateTime(start.DateTime),
            TimeOnly.FromDateTime(start.DateTime),
            TimeOnly.FromDateTime(end.DateTime),
            Enum.Parse<AppointmentStatus>(row.Status, ignoreCase: true),
            row.IsInProgress);
    }

    // Propiedades con init para que EF pueda componer filtros y orden sobre las columnas de la vista.
    private sealed class ScheduleRow
    {
        public int Id { get; init; }
        public int DoctorId { get; init; }
        public int PatientId { get; init; }
        public string PatientFirstName { get; init; } = null!;
        public string PatientLastName { get; init; } = null!;
        public int SpecialtyId { get; init; }
        public string SpecialtyName { get; init; } = null!;
        public DateTimeOffset StartsAt { get; init; }
        public DateTimeOffset EndsAt { get; init; }
        public string Status { get; init; } = null!;
        public bool IsInProgress { get; init; }
    }

    private sealed record DetailRow(
        int Id,
        int PatientId,
        string PatientFirstName,
        string PatientLastName,
        string PatientPhoneNumber,
        string PatientEmail,
        int SpecialtyId,
        string SpecialtyName,
        DateTimeOffset StartsAt,
        DateTimeOffset EndsAt,
        string Status,
        bool IsInProgress,
        string? ReasonForVisit);
}
