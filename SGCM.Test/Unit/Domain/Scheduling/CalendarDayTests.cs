using SGCM.Data.Domain.Scheduling.Calendar;
using Shouldly;

namespace SGCM.Test.Unit.Domain.Scheduling;

public sealed class CalendarDayTests
{
    private static readonly DateOnly Date = new(2027, 1, 21);
    private static readonly DateTimeOffset CheckedAt = new(2027, 1, 4, 6, 0, 0, TimeSpan.FromHours(-4));

    [Fact]
    public void WorkingDay_guarda_la_fecha_sin_nombre_y_la_hora_en_UTC()
    {
        var day = CalendarDay.WorkingDay(Date, CheckedAt);

        day.Date.ShouldBe(Date);
        day.IsHoliday.ShouldBeFalse();
        day.HolidayName.ShouldBeNull();
        day.CheckedAt.ShouldBe(CheckedAt);
        day.CheckedAt.Offset.ShouldBe(TimeSpan.Zero);
    }

    [Fact]
    public void Holiday_guarda_la_fecha_el_nombre_y_la_hora_en_UTC()
    {
        var result = CalendarDay.Holiday(Date, "Día de la Altagracia", CheckedAt);

        result.IsSuccess.ShouldBeTrue();
        result.Value.Date.ShouldBe(Date);
        result.Value.IsHoliday.ShouldBeTrue();
        result.Value.HolidayName.ShouldBe("Día de la Altagracia");
        result.Value.CheckedAt.ShouldBe(CheckedAt);
        result.Value.CheckedAt.Offset.ShouldBe(TimeSpan.Zero);
    }

    [Fact]
    public void Holiday_recorta_los_espacios_del_nombre()
    {
        CalendarDay.Holiday(Date, "  Año Nuevo  ", CheckedAt).Value.HolidayName.ShouldBe("Año Nuevo");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Holiday_sin_nombre_falla(string? name)
    {
        CalendarDay.Holiday(Date, name, CheckedAt).Error.ShouldBe(CalendarDayErrors.HolidayNameRequired);
    }

    [Fact]
    public void Holiday_acepta_el_nombre_de_la_longitud_maxima()
    {
        var name = new string('a', CalendarDay.HolidayNameMaxLength);

        CalendarDay.Holiday(Date, name, CheckedAt).Value.HolidayName.ShouldBe(name);
    }

    [Fact]
    public void Holiday_con_nombre_mas_largo_que_el_maximo_falla()
    {
        var name = new string('a', CalendarDay.HolidayNameMaxLength + 1);

        CalendarDay.Holiday(Date, name, CheckedAt).Error.ShouldBe(CalendarDayErrors.HolidayNameTooLong);
    }

    [Fact]
    public void La_longitud_maxima_del_nombre_es_la_de_la_columna()
    {
        CalendarDay.HolidayNameMaxLength.ShouldBe(150);
    }
}
