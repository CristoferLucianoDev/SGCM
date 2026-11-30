using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SGCM.Data.Application.Abstractions.ContactVerification;
using SGCM.Data.Application.Abstractions.Holidays;
using SGCM.Data.Application.Abstractions.Notifications;
using SGCM.Data.Application.Abstractions.Persistence;
using SGCM.Data.Application.Abstractions.Reporting;
using SGCM.Data.Domain.Clinical.MedicalRecords;
using SGCM.Data.Domain.Identity.Users;
using SGCM.Data.Domain.Messaging.Reminders;
using SGCM.Data.Domain.Messaging.ReminderTemplates;
using SGCM.Data.Domain.People.Doctors;
using SGCM.Data.Domain.People.InsuranceProviders;
using SGCM.Data.Domain.People.Patients;
using SGCM.Data.Domain.People.Specialties;
using SGCM.Data.Infrastructure.ContactVerification;
using SGCM.Data.Infrastructure.Holidays;
using SGCM.Data.Infrastructure.Notifications;
using SGCM.Data.Infrastructure.Notifications.Channels;
using SGCM.Data.Infrastructure.Persistence;
using SGCM.Data.Infrastructure.Persistence.Interceptors;
using SGCM.Data.Infrastructure.Persistence.Readers;
using SGCM.Data.Infrastructure.Persistence.Repositories.Clinical;
using SGCM.Data.Infrastructure.Persistence.Repositories.Identity;
using SGCM.Data.Infrastructure.Persistence.Repositories.Messaging;
using SGCM.Data.Infrastructure.Persistence.Repositories.People;
using SGCM.Data.Application.Abstractions.Security;
using SGCM.Data.Application.Abstractions.Services;
using SGCM.Data.Infrastructure.Security;
using SGCM.Data.Infrastructure.Services;
using SGCM.Data.Domain.Scheduling.Appointments;
using SGCM.Data.Domain.Scheduling.Availability;
using SGCM.Data.Domain.Scheduling.Calendar;
using SGCM.Data.Domain.Scheduling.Reports;
using SGCM.Data.Infrastructure.Persistence.Repositories.Scheduling;
using SGCM.Data.Infrastructure.Reporting;

namespace SGCM.Data.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services)
    {
        services.AddPersistence();
        services.AddNotifications();
        services.AddSecurity();
        services.AddContactVerification();
        services.AddHolidays();

        services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();
        services.AddSingleton<IRandomNumberGenerator, SystemRandomNumberGenerator>();

        return services;
    }

    private static IServiceCollection AddNotifications(this IServiceCollection services)
    {
        services.AddSingleton(_ => new NotificationTemplateStore());
        services.AddSingleton<ITemplateRenderer, TemplateRenderer>();

        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<INotificationChannel, EmailNotificationChannel>();
        services.AddScoped<IEmailTransport, SmtpEmailTransport>();

        return services;
    }

    private static IServiceCollection AddPersistence(this IServiceCollection services)
    {
        services.AddScoped<DomainEventsQueue>();
        services.AddScoped<DomainEventDispatcher>();
        services.AddScoped<DomainEventsInterceptor>();

        services.AddDbContext<AppDbContext>((provider, options) => options
            .UseNpgsql(provider.GetRequiredService<IOptions<DatabaseOptions>>().Value.SgcmDatabase)
            .UseSnakeCaseNamingConvention()
            .AddInterceptors(provider.GetRequiredService<DomainEventsInterceptor>()));

        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<ISpecialtyRepository, SpecialtyRepository>();
        services.AddScoped<IPatientRepository, PatientRepository>();
        services.AddScoped<IDoctorRepository, DoctorRepository>();
        services.AddScoped<IInsuranceProviderRepository, InsuranceProviderRepository>();
        services.AddScoped<IDoctorAvailabilitySeriesRepository, DoctorAvailabilitySeriesRepository>();
        services.AddScoped<IDoctorAvailabilityRepository, DoctorAvailabilityRepository>();
        services.AddScoped<IAppointmentRepository, AppointmentRepository>();
        services.AddScoped<ICalendarDayRepository, CalendarDayRepository>();
        services.AddScoped<IAppointmentReportLogRepository, AppointmentReportLogRepository>();
        services.AddScoped<IMedicalRecordRepository, MedicalRecordRepository>();
        services.AddScoped<IMedicalRecordAccessLogRepository, MedicalRecordAccessLogRepository>();
        services.AddScoped<IReminderRepository, ReminderRepository>();
        services.AddScoped<IReminderTemplateRepository, ReminderTemplateRepository>();
        // Un exportador por formato: el caso de uso recibe todos y elige el suyo por ReportFormat.
        services.AddSingleton<IReportExporter, PdfReportExporter>();
        services.AddSingleton<IReportExporter, ExcelReportExporter>();
        services.AddSingleton<IReportExporter, WordReportExporter>();
        services.AddScoped<IUserProfileReader, UserProfileReader>();
        services.AddScoped<IDoctorProfileCatalogReader, DoctorProfileCatalogReader>();
        services.AddScoped<ILocationCatalogReader, LocationCatalogReader>();
        services.AddScoped<ITwoFactorStatusReader, TwoFactorStatusReader>();
        services.AddScoped<ISpecialtyListReader, SpecialtyListReader>();
        services.AddScoped<IReminderTemplateListReader, ReminderTemplateListReader>();
        services.AddScoped<IAvailabilitySeriesListReader, AvailabilitySeriesListReader>();
        services.AddScoped<IInsuranceProviderListReader, InsuranceProviderListReader>();
        services.AddScoped<IDoctorSearchReader, DoctorSearchReader>();
        services.AddScoped<IDoctorProfileReader, DoctorProfileReader>();
        services.AddScoped<IMyPatientProfileReader, MyPatientProfileReader>();
        services.AddScoped<IMyDoctorProfileReader, MyDoctorProfileReader>();
        services.AddScoped<IInsuranceProviderReader, InsuranceProviderReader>();
        services.AddScoped<IActiveDoctorReader, ActiveDoctorReader>();
        services.AddScoped<IDoctorPatientRelationshipReader, DoctorPatientRelationshipReader>();
        services.AddScoped<IMedicalHistoryReader, MedicalHistoryReader>();
        services.AddScoped<IActiveAppointmentReader, ActiveAppointmentReader>();
        services.AddScoped<IAppointmentPatientNameReader, AppointmentPatientNameReader>();
        services.AddScoped<IAppointmentNotificationReader, AppointmentNotificationReader>();
        services.AddScoped<IPatientAppointmentHistoryReader, PatientAppointmentHistoryReader>();
        services.AddScoped<IAppointmentReportReader, AppointmentReportReader>();
        services.AddScoped<IDoctorScheduleReader, DoctorScheduleReader>();

        return services;
    }

    private static IServiceCollection AddContactVerification(this IServiceCollection services)
    {
        // El timeout sale de la configuración ya validada al arrancar, no de un valor fijo.
        services.AddHttpClient<IEmailVerifier, AbstractEmailVerifier>((provider, client) =>
            client.Timeout = ResolveTimeout(provider));
        services.AddHttpClient<IPhoneVerifier, AbstractPhoneVerifier>((provider, client) =>
                client.Timeout = ResolveTimeout(provider))
            // El teléfono del paciente viaja en la query de la URL, y IHttpClientFactory registra la URL completa de
            // cada petición. Se quitan sus loggers para que el número no llegue a ningún log, sin importar el nivel.
            .RemoveAllLoggers();

        return services;
    }

    private static TimeSpan ResolveTimeout(IServiceProvider provider) =>
        TimeSpan.FromSeconds(provider.GetRequiredService<IOptions<ContactVerificationOptions>>().Value.TimeoutSeconds);

    private static IServiceCollection AddHolidays(this IServiceCollection services)
    {
        // El timeout sale de la configuración ya validada al arrancar, no de un valor fijo.
        services.AddHttpClient<IPublicHolidayProvider, AbstractPublicHolidayProvider>((provider, client) =>
                client.Timeout = TimeSpan.FromSeconds(
                    provider.GetRequiredService<IOptions<HolidayApiOptions>>().Value.TimeoutSeconds))
            // Esta API solo acepta la key en la URL (api_key). IHttpClientFactory registra la URL completa de cada
            // petición, así que se quitan sus loggers para que la key no llegue a ningún log, sin importar el nivel
            // configurado.
            .RemoveAllLoggers();

        return services;
    }

    private static IServiceCollection AddSecurity(this IServiceCollection services)
    {
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<ISecureTokenGenerator, SecureTokenGenerator>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddScoped<ISessionService, SessionService>();
        services.AddSingleton<IAttemptLimiter, MemoryAttemptLimiter>();
        services.AddSingleton<ITemporaryPasswordGenerator, TemporaryPasswordGenerator>();

        return services;
    }
}
