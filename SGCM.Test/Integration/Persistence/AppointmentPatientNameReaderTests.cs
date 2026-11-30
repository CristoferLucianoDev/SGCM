using Microsoft.EntityFrameworkCore;
using SGCM.Data.Domain.Common.ValueObjects;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Data.Infrastructure.Persistence.Readers;
using SGCM.Test.Common.Database;
using SGCM.Test.Common.Mothers;
using Shouldly;

namespace SGCM.Test.Integration.Persistence;

/// <summary>Nombre del paciente de cada cita contra la base real.</summary>
[Trait("Category", "Integration")]
public sealed class AppointmentPatientNameReaderTests(PostgresFixture database) : IntegrationTestBase(database)
{
    private static readonly DateTimeOffset Day = new(2027, 1, 4, 8, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task GetPatientNamesAsync_devuelve_el_nombre_completo_de_cada_cita_pedida()
    {
        await using var context = DoctorPersistenceData.Context(Database.ConnectionString);
        var doctor = await DoctorPersistenceData.SeedAsync(context, associations: 1);
        var first = await InsertAsync(context, doctor, Day);
        var second = await InsertAsync(context, doctor, Day.AddHours(3));
        var notRequested = await InsertAsync(context, doctor, Day.AddHours(6));

        var names = await new AppointmentPatientNameReader(context)
            .GetPatientNamesAsync([first, second], CancellationToken.None);

        names.Keys.ShouldBe(new[] { first, second }, ignoreOrder: true);
        names[first].ShouldBe("Ana Pérez");
        names.ContainsKey(notRequested).ShouldBeFalse();
    }

    [Fact]
    public async Task GetPatientNamesAsync_sin_ids_o_con_una_cita_inexistente_devuelve_un_diccionario_vacio()
    {
        await using var context = DoctorPersistenceData.Context(Database.ConnectionString);
        var reader = new AppointmentPatientNameReader(context);

        (await reader.GetPatientNamesAsync([], CancellationToken.None)).ShouldBeEmpty();
        (await reader.GetPatientNamesAsync([int.MaxValue], CancellationToken.None)).ShouldBeEmpty();
    }

    /// <summary>
    /// Inserta la cita de un paciente nuevo, para no chocar con la restricción de traslape del paciente. Antes abre un
    /// bloque del médico que cubre exactamente la cita, porque el trigger de la tabla lo exige.
    /// </summary>
    private static async Task<int> InsertAsync(AppDbContext context, DoctorSeed doctor, DateTimeOffset startsAt)
    {
        var user = UserMother.WithRole(
            UserRole.Patient, email: Email.Create($"paciente-{Guid.NewGuid():N}@correo.com").Value);
        context.Users.Add(user);
        await context.SaveChangesAsync();
        await TestDataSeeder.InsertPatientProfileAsync(context, user.Id);
        var patientId = await context.Patients.Where(patient => patient.UserId == user.Id)
            .Select(patient => patient.Id).SingleAsync();
        await context.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO scheduling.doctor_availability (doctor_id, series_id, starts_at, ends_at, is_available)
            VALUES ({doctor.DoctorId}, NULL, {startsAt}, {startsAt.AddHours(AppointmentMother.DurationHours)}, true)
            """);

        return await TestDataSeeder.InsertAppointmentInStatusAsync(
            context, patientId, doctor.DoctorId, doctor.SpecialtyIds[0], startsAt, AppointmentMother.DurationHours, "pending");
    }
}
