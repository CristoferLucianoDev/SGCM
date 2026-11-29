using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;
using SGCM.Data.Domain.Scheduling.Calendar;
using SGCM.Data.Infrastructure.Persistence;
using Shouldly;

namespace SGCM.Test.Unit.Infrastructure;

public class CalendarDayMappingTests
{
    private static readonly StoreObjectIdentifier CalendarDayTable =
        StoreObjectIdentifier.Table("calendar_day", "scheduling");

    [Fact]
    public void CalendarDay_se_mapea_a_su_tabla_y_clave_con_identidad_always()
    {
        using var context = CreateContext();
        var entity = context.Model.FindEntityType(typeof(CalendarDay))!;

        entity.GetTableName().ShouldBe("calendar_day");
        entity.GetSchema().ShouldBe("scheduling");
        entity.FindPrimaryKey()!.GetName().ShouldBe("pk_calendar_day");
        entity.FindPrimaryKey()!.Properties.Single().Name.ShouldBe(nameof(CalendarDay.Id));
        var id = entity.FindProperty(nameof(CalendarDay.Id))!;
        id.ValueGenerated.ShouldBe(ValueGenerated.OnAdd);
        id.GetValueGenerationStrategy().ShouldBe(NpgsqlValueGenerationStrategy.IdentityAlwaysColumn);
    }

    [Theory]
    [InlineData(nameof(CalendarDay.Id), "id", "integer", null, false)]
    [InlineData(nameof(CalendarDay.Date), "calendar_date", "date", null, false)]
    [InlineData(nameof(CalendarDay.IsHoliday), "is_holiday", "boolean", null, false)]
    [InlineData(nameof(CalendarDay.HolidayName), "holiday_name", "character varying(150)", 150, true)]
    [InlineData(nameof(CalendarDay.CheckedAt), "checked_at", "timestamp with time zone", null, false)]
    public void CalendarDay_respeta_columnas_tipos_longitudes_y_obligatoriedad(
        string propertyName, string columnName, string columnType, int? maxLength, bool isNullable)
    {
        using var context = CreateContext();
        var property = context.Model.FindEntityType(typeof(CalendarDay))!.FindProperty(propertyName)!;

        property.GetColumnName(CalendarDayTable).ShouldBe(columnName);
        property.GetColumnType().ShouldBe(columnType);
        property.GetMaxLength().ShouldBe(maxLength);
        property.IsNullable.ShouldBe(isNullable);
    }

    [Fact]
    public void CalendarDay_solo_persiste_sus_datos_y_la_hora_de_consulta_la_envia_la_aplicacion()
    {
        using var context = CreateContext();
        var entity = context.Model.FindEntityType(typeof(CalendarDay))!;

        entity.GetProperties().Select(property => property.Name).ShouldBe(new[]
        {
            "Id", "Date", "IsHoliday", "HolidayName", "CheckedAt"
        }, ignoreOrder: true);
        entity.FindNavigation(nameof(CalendarDay.DomainEvents)).ShouldBeNull();
        entity.FindProperty(nameof(CalendarDay.CheckedAt))!.ValueGenerated.ShouldBe(ValueGenerated.Never);
    }

    private static AppDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql()
            .UseSnakeCaseNamingConvention()
            .Options);
}
