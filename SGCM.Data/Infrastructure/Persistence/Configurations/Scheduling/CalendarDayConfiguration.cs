using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SGCM.Data.Domain.Scheduling.Calendar;

namespace SGCM.Data.Infrastructure.Persistence.Configurations.Scheduling;

internal sealed class CalendarDayConfiguration : IEntityTypeConfiguration<CalendarDay>
{
    public void Configure(EntityTypeBuilder<CalendarDay> builder)
    {
        builder.ToTable("calendar_day", "scheduling");

        builder.HasKey(day => day.Id);
        builder.Property(day => day.Id).UseIdentityAlwaysColumn();

        builder.Property(day => day.Date).HasColumnName("calendar_date").IsRequired();
        builder.Property(day => day.IsHoliday).IsRequired();
        builder.Property(day => day.HolidayName).HasMaxLength(CalendarDay.HolidayNameMaxLength);
        // El dominio envía la hora de la consulta, sin delegarla a la base de datos.
        builder.Property(day => day.CheckedAt).IsRequired().ValueGeneratedNever();

        builder.Ignore(day => day.DomainEvents);
    }
}
