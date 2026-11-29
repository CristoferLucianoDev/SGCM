using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using SGCM.Data.Domain.Scheduling.Calendar;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Web;
using SGCM.Web.Contracts.Scheduling;
using Shouldly;

namespace SGCM.Test.Integration.Scheduling;

/// <summary>
/// Crear un bloque suelto en un día registrado como feriado se rechaza, y un día laborable confirmado o un feriado
/// de otro día no lo impide.
/// </summary>
[Trait("Category", "Integration")]
public sealed class CreateAvailabilityBlockHolidayTests(PostgresFixture database) : AppointmentCancellationTestBase(database)
{
    private const string BlocksUrl = "/api/doctors/me/availability-blocks";
    private const string HolidayCode = "Availability.Holiday";
    private const string HolidayName = "Día de prueba";
    private const int BlockDaysAhead = 20;
    private const int StartHour = 8;
    private const int EndHour = 14;

    [Fact]
    public async Task Un_bloque_suelto_en_un_dia_feriado_responde_400_con_el_codigo_de_feriado()
    {
        var doctor = await SeedDoctorAsync();
        var day = Today().AddDays(BlockDaysAhead);
        await InsertCalendarDayAsync(CalendarDay.Holiday(day, HolidayName, Clock.UtcNow).Value);

        using var response = await doctor.Client.PostAsJsonAsync(BlocksUrl, Request(day));

        var title = await AssertErrorAsync(response, HttpStatusCode.BadRequest, HolidayCode);
        title.ShouldContain("feriado");
        (await CountBlocksAsync(doctor.DoctorId)).ShouldBe(0);
    }

    [Fact]
    public async Task Un_bloque_suelto_en_un_dia_laborable_confirmado_se_crea()
    {
        var doctor = await SeedDoctorAsync();
        var day = Today().AddDays(BlockDaysAhead);
        await InsertCalendarDayAsync(CalendarDay.WorkingDay(day, Clock.UtcNow));

        using var response = await doctor.Client.PostAsJsonAsync(BlocksUrl, Request(day));

        await response.ShouldHaveStatusAsync(HttpStatusCode.Created);
        (await CountBlocksAsync(doctor.DoctorId)).ShouldBe(1);
    }

    [Fact]
    public async Task Un_feriado_de_otro_dia_no_impide_crear_el_bloque()
    {
        var doctor = await SeedDoctorAsync();
        var day = Today().AddDays(BlockDaysAhead);
        await InsertCalendarDayAsync(CalendarDay.Holiday(day.AddDays(1), HolidayName, Clock.UtcNow).Value);

        using var response = await doctor.Client.PostAsJsonAsync(BlocksUrl, Request(day));

        await response.ShouldHaveStatusAsync(HttpStatusCode.Created);
    }

    private static CreateAvailabilityBlockRequest Request(DateOnly day) =>
        new(day, new TimeOnly(StartHour, 0), new TimeOnly(EndHour, 0));

    private Task InsertCalendarDayAsync(CalendarDay day) =>
        WithContextAsync(async context =>
        {
            context.CalendarDays.Add(day);
            await context.SaveChangesAsync();
        });

    private async Task<int> CountBlocksAsync(int doctorId)
    {
        var count = 0;
        await WithContextAsync(async context => count = (await context.Database.SqlQuery<int>(
            $"""
            SELECT count(*)::int AS "Value"
            FROM scheduling.doctor_availability
            WHERE doctor_id = {doctorId}
            """).ToListAsync()).Single());
        return count;
    }
}
