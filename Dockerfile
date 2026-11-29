# Etapa de compilación: el SDK pesa mucho y no debe llegar a la imagen final.
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Primero solo los archivos de restauración: mientras no cambien, Docker reutiliza la capa
# del restore y no vuelve a bajar los paquetes en cada cambio de código.
COPY SGCM.sln global.json nuget.config Directory.Build.props Directory.Packages.props ./
COPY SGCM.Data/SGCM.Data.csproj SGCM.Data/packages.lock.json SGCM.Data/
COPY SGCM.Web/SGCM.Web.csproj SGCM.Web/packages.lock.json SGCM.Web/

# --locked-mode hace que la imagen use exactamente las versiones de packages.lock.json.
RUN dotnet restore SGCM.Web/SGCM.Web.csproj --locked-mode

COPY SGCM.Data/ SGCM.Data/
COPY SGCM.Web/ SGCM.Web/

# --no-restore: el restore ya se hizo arriba y así no se invalida la caché de paquetes.
RUN dotnet publish SGCM.Web/SGCM.Web.csproj -c Release --no-restore -o /app/publish

# Etapa final: solo el runtime de ASP.NET.
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

# El sink de archivo de Serilog escribe en /app/logs y el contenedor no corre como root,
# así que la carpeta debe existir y pertenecer al usuario de la app.
RUN mkdir -p /app/logs && chown $APP_UID /app/logs

USER $APP_UID

# Las imágenes de .NET 8 escuchan en el puerto 8080; la terminación TLS la hace el proxy.
# ASPNETCORE_ENVIRONMENT y los secretos no se definen aquí: los pone el host.
EXPOSE 8080

ENTRYPOINT ["dotnet", "SGCM.Web.dll"]
