using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;

namespace SGCM.Web.Hosting;

/// <summary>
/// Registra la lectura de los encabezados <c>X-Forwarded-*</c> que añaden los proxies inversos.
/// </summary>
public static class ForwardedHeadersRegistration
{
    /// <summary>
    /// Configura <see cref="ForwardedHeadersOptions"/> para que la app vea la IP y el esquema
    /// del cliente y no los del proxy. El límite de proxies sale de <see cref="ReverseProxyOptions"/>.
    /// </summary>
    /// <param name="services">Colección de servicios de la app.</param>
    /// <returns>La misma colección, para encadenar llamadas.</returns>
    public static IServiceCollection AddSgcmForwardedHeaders(this IServiceCollection services)
    {
        services.AddOptions<ForwardedHeadersOptions>()
            .Configure<IOptions<ReverseProxyOptions>>((options, proxyOptions) =>
            {
                options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

                // Con ForwardLimit = N solo se leen los N últimos valores de X-Forwarded-For, los que
                // añadieron nuestros proxies. Así una IP que el cliente escriba de más en el
                // encabezado queda fuera y no se toma como la real.
                options.ForwardLimit = proxyOptions.Value.ForwardLimit;

                // Se vacían las listas (por defecto solo confían en loopback) porque las IPs de los
                // proxies de Render y Netlify no son fijas ni se publican: no hay una lista que
                // configurar. La protección contra el falseo la da ForwardLimit.
                options.KnownNetworks.Clear();
                options.KnownProxies.Clear();
            });

        return services;
    }
}
