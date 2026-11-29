using Microsoft.Extensions.Options;
using NSubstitute;
using SGCM.Data.Application.Abstractions.Holidays;
using SGCM.Data.Application.Scheduling;
using SGCM.Data.Application.Scheduling.Commands.SyncPublicHolidays;
using SGCM.Data.Domain.Common;
using SGCM.Data.Domain.Scheduling;
using SGCM.Data.Domain.Scheduling.Calendar;
using SGCM.Test.Common.Fakes;
using SGCM.Test.Common.Mothers;
using Shouldly;

namespace SGCM.Test.Unit.Application.Scheduling;

public sealed class SyncPublicHolidaysCommandHandlerTests
{
    // Lunes 4 de enero de 2027 a las 6:00 en Santo Domingo. Con horizonte de 10 días y margen de 5, se revisa del
    // 4 al 19 de enero: 16 días.
    private static readonly DateOnly Today = new(2027, 1, 4);
    private static readonly DateOnly Last = new(2027, 1, 19);
    private const int RangeDays = 16;

    private readonly IPublicHolidayProvider _provider = Substitute.For<IPublicHolidayProvider>();
    private readonly FakeDateTimeProvider _clock = new() { UtcNow = new DateTimeOffset(2027, 1, 4, 10, 0, 0, TimeSpan.Zero) };
    private readonly SchedulingOptions _scheduling = new()
    {
        TimeZone = "America/Santo_Domingo",
        BookingHorizonDays = 10
    };

    private readonly HolidaySyncOptions _sync = new()
    {
        ExtraDaysBeyondHorizon = 5,
        MaxDatesPerRun = 100,
        RequestSpacingMilliseconds = 0
    };

    private ICalendarDayRepository _calendarDays = CalendarDayMother.Repository();
    private readonly List<CalendarDay> _added = [];

    public SyncPublicHolidaysCommandHandlerTests()
    {
        _provider.GetHolidaysAsync(Arg.Any<DateOnly>(), Arg.Any<CancellationToken>())
            .Returns(HolidayLookup.Success([]));
    }

    [Fact]
    public async Task Revisa_solo_los_dias_sin_revisar_del_rango()
    {
        _calendarDays = CalendarDayMother.Repository(checkedDates: [Today, Today.AddDays(1), Today.AddDays(2)]);

        var result = await Handle();

        result.Value.ShouldBe(RangeDays - 3);
        _added.Select(day => day.Date).ShouldBe(Enumerable.Range(3, RangeDays - 3).Select(Today.AddDays));
        await _provider.DidNotReceive().GetHolidaysAsync(Today, Arg.Any<CancellationToken>());
        await _provider.DidNotReceive().GetHolidaysAsync(Today.AddDays(2), Arg.Any<CancellationToken>());
        await _provider.Received(1).GetHolidaysAsync(Today.AddDays(3), CancellationToken.None);
    }

    [Fact]
    public async Task Consulta_desde_hoy_hasta_el_horizonte_mas_el_margen()
    {
        await Handle();

        await _calendarDays.Received(1).ListCheckedDatesAsync(Today, Last, CancellationToken.None);
        _added.Select(day => day.Date).ShouldBe(Enumerable.Range(0, RangeDays).Select(Today.AddDays));
    }

    [Fact]
    public async Task Hoy_se_cuenta_en_hora_local()
    {
        // 5 de enero a las 03:00 UTC todavía es lunes 4 en Santo Domingo.
        _clock.UtcNow = new DateTimeOffset(2027, 1, 5, 3, 0, 0, TimeSpan.Zero);

        await Handle();

        await _calendarDays.Received(1).ListCheckedDatesAsync(Today, Last, CancellationToken.None);
    }

    [Fact]
    public async Task Respeta_el_maximo_de_fechas_por_ejecucion_y_empieza_por_las_mas_cercanas()
    {
        _sync.MaxDatesPerRun = 3;

        var result = await Handle();

        result.Value.ShouldBe(3);
        _added.Select(day => day.Date).ShouldBe([Today, Today.AddDays(1), Today.AddDays(2)]);
        await _provider.ReceivedWithAnyArgs(3).GetHolidaysAsync(default, default);
    }

    [Fact]
    public async Task Se_detiene_en_el_primer_fallo_sin_consultar_los_demas_dias()
    {
        _provider.GetHolidaysAsync(Today.AddDays(2), Arg.Any<CancellationToken>()).Returns(HolidayLookup.Failed());

        var result = await Handle();

        result.Value.ShouldBe(2);
        _added.Select(day => day.Date).ShouldBe([Today, Today.AddDays(1)]);
        await _provider.ReceivedWithAnyArgs(3).GetHolidaysAsync(default, default);
    }

    [Fact]
    public async Task Con_el_proveedor_caido_no_registra_nada()
    {
        _provider.GetHolidaysAsync(Arg.Any<DateOnly>(), Arg.Any<CancellationToken>()).Returns(HolidayLookup.Failed());

        var result = await Handle();

        result.Value.ShouldBe(0);
        _added.ShouldBeEmpty();
        await _provider.ReceivedWithAnyArgs(1).GetHolidaysAsync(default, default);
    }

    [Fact]
    public async Task Registra_el_feriado_con_el_primer_nombre_y_los_demas_dias_como_laborables()
    {
        var holiday = Today.AddDays(3);
        _provider.GetHolidaysAsync(holiday, Arg.Any<CancellationToken>())
            .Returns(HolidayLookup.Success(["Día de los Reyes", "Otro nombre"]));

        await Handle();

        var registered = _added.Single(day => day.Date == holiday);
        registered.IsHoliday.ShouldBeTrue();
        registered.HolidayName.ShouldBe("Día de los Reyes");
        registered.CheckedAt.ShouldBe(_clock.UtcNow);
        var working = _added.Where(day => day.Date != holiday).ToList();
        working.Count.ShouldBe(RangeDays - 1);
        working.ShouldAllBe(day => !day.IsHoliday && day.HolidayName == null && day.CheckedAt == _clock.UtcNow);
    }

    [Fact]
    public async Task Recorta_un_nombre_mas_largo_que_el_maximo_para_poder_registrar_el_dia()
    {
        _provider.GetHolidaysAsync(Today, Arg.Any<CancellationToken>())
            .Returns(HolidayLookup.Success([new string('a', CalendarDay.HolidayNameMaxLength + 20)]));

        var result = await Handle();

        result.IsSuccess.ShouldBeTrue();
        _added.Single(day => day.Date == Today).HolidayName!.Length.ShouldBe(CalendarDay.HolidayNameMaxLength);
    }

    [Fact]
    public async Task Con_todos_los_dias_revisados_no_consulta_al_proveedor()
    {
        _calendarDays = CalendarDayMother.Repository(
            checkedDates: Enumerable.Range(0, RangeDays).Select(Today.AddDays).ToList());

        var result = await Handle();

        result.Value.ShouldBe(0);
        await _provider.DidNotReceiveWithAnyArgs().GetHolidaysAsync(default, default);
    }

    private Task<Result<int>> Handle()
    {
        _calendarDays.When(repository => repository.Add(Arg.Any<CalendarDay>()))
            .Do(call => _added.Add(call.Arg<CalendarDay>()));

        return new SyncPublicHolidaysCommandHandler(
                _calendarDays, _provider, _clock, BusinessCalendar.ForTimeZone(_scheduling.TimeZone),
                Options.Create(_scheduling), Options.Create(_sync))
            .HandleAsync(new SyncPublicHolidaysCommand(), CancellationToken.None);
    }
}
