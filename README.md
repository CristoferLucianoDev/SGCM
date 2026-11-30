<div align="center">

# SGCM

### Sistema de Gestión de Citas Médicas

Agende, confirme y dé seguimiento a las citas médicas desde un solo lugar, con recordatorios automáticos e historial clínico.

**[Abrir la aplicación: sgcm-citas.netlify.app](https://sgcm-citas.netlify.app)**

[![SGCM CI](https://github.com/CristoferLucianoDev/SGCM/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/CristoferLucianoDev/SGCM/actions/workflows/ci.yml)
![.NET](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-contenedor-2496ED?logo=docker&logoColor=white)

</div>

---

## Descripción

**SGCM** conecta a pacientes, médicos y administradores de un centro médico en una sola plataforma. Reemplaza las llamadas, los mensajes sueltos y las agendas en papel por un flujo ordenado: el paciente encuentra a su médico y reserva un horario libre, el médico confirma y atiende, y el sistema se encarga de avisar a ambos en cada paso.

Los **pacientes** buscan médicos por especialidad, reservan, reprograman o cancelan sus citas y consultan su historial médico. Los **médicos** definen su disponibilidad, gestionan su agenda, registran la información clínica de cada consulta y generan reportes. Los **administradores** mantienen los catálogos de especialidades y de proveedores de seguros sobre los que opera todo el sistema.

La plataforma aplica reglas de negocio claras: los horarios se calculan a partir de la disponibilidad real de cada médico, las citas sin confirmar vencen solas y los feriados nacionales se tienen en cuenta al ofrecer horarios.

## Funcionalidades

### Pacientes

* Registro con confirmación de la cuenta por correo electrónico y reenvío del enlace.
* Perfil personal con verificación de correo y de teléfono.
* Búsqueda de médicos y consulta del detalle de cada uno.
* Consulta de horarios libres y agendamiento de citas.
* Cancelación y reprogramación de citas dentro de los plazos permitidos.
* Seguimiento del estado de cada cita y avisos por correo.
* Historial médico con la información registrada por los médicos.

### Médicos

* Perfil profesional y selección de las especialidades que atiende.
* Disponibilidad mediante horario semanal recurrente y bloques puntuales, con edición, cierre y reprogramación.
* Agenda en lista y en calendario.
* Confirmación o rechazo de las citas solicitadas, y cancelación, reprogramación, extensión y cierre de las citas en curso.
* Registro de la información médica de cada consulta.
* Consulta del historial médico de sus pacientes.
* Recordatorios: plantillas propias, vista previa y envío manual a los pacientes de una cita.
* Reportes de citas con filtros y exportación a PDF, Excel y Word.

### Administración

* Alta, edición, activación y desactivación de especialidades médicas.
* Alta y edición de proveedores de seguros.

### Plataforma

* **Sesión segura:** inicio y cierre de sesión, renovación automática de la sesión, recuperación y cambio de contraseña.
* **Recordatorios automáticos:** el sistema envía a los pacientes el recordatorio de su cita con la antelación configurada.
* **Gestión automática de citas:** las citas sin confirmar vencen al cumplirse el plazo y las atendidas se cierran solas.
* **Feriados nacionales:** se sincronizan automáticamente y se respetan al generar y crear la disponibilidad.
* **Verificación de contacto:** el correo y el teléfono se validan al registrar y al editar los perfiles.
* **Primer acceso de médicos:** las cuentas de médico las crea un administrador con una contraseña temporal que debe cambiarse al ingresar.
* **Reportes en PDF, Excel y Word.**
* **Reporte de problemas** desde la propia aplicación, sin necesidad de iniciar sesión.

## Arquitectura

```mermaid
flowchart LR
    CLIENTE["Cliente web<br/>Angular · Netlify"] -->|"/api (proxy)"| API["API REST<br/>ASP.NET Core · contenedor Docker en Render"]

    subgraph NUCLEO["Núcleo de la aplicación · Clean Architecture"]
        direction TB
        APP["Application<br/>casos de uso y validaciones"]
        DOMAIN["Domain<br/>agregados y reglas de negocio"]
        INFRA["Infrastructure<br/>persistencia, seguridad e integraciones"]
        APP --> DOMAIN
        INFRA --> APP
    end

    API --> APP
    INFRA --> DB[("PostgreSQL<br/>Supabase")]
    INFRA --> CORREO["Correo<br/>Mailjet"]
    INFRA --> ABSTRACT["Abstract API<br/>verificación de contacto y feriados"]
    CLIENTE --> FORMSUBMIT["FormSubmit<br/>reporte de problemas"]
```

SGCM sigue Clean Architecture y Domain-Driven Design. Las dependencias apuntan siempre hacia el dominio: `Domain` no conoce a ninguna otra capa, `Application` define las interfaces que `Infrastructure` implementa y la API solo compone y expone los casos de uso. El sistema se organiza en cinco módulos que se repiten en cada capa: `Identity` (cuentas y sesiones), `People` (pacientes, médicos, especialidades y seguros), `Scheduling` (disponibilidad y citas), `Clinical` (información médica e historial) y `Messaging` (recordatorios y plantillas).

## Seguridad

* **Tokens de acceso JWT de corta duración**, 15 minutos por defecto, firmados con una clave que el sistema exige de al menos 32 bytes.
* **Renovación de sesión con rotación del refresh token**, que viaja en una cookie `HttpOnly`, `Secure` y `SameSite=Strict`, inaccesible para el JavaScript de la página. Si se presenta un token ya rotado fuera del margen de tolerancia, se detecta como reutilización. Cada usuario tiene un máximo de sesiones activas.
* **Contraseñas con hash PBKDF2** (formato de ASP.NET Core Identity); nunca se guardan en texto plano. La verificación de correos inexistentes tarda lo mismo que la de uno real, para no revelar qué cuentas existen.
* **Límite de intentos** en el inicio de sesión, por correo y por dirección IP, y en la solicitud de recuperación de contraseña.
* **Confirmación de correo** obligatoria para activar las cuentas de pacientes; las cuentas no confirmadas se eliminan automáticamente.
* **Contraseña temporal** para las cuentas de médico, con cambio obligatorio en el primer acceso antes de operar.
* **Autorización por rol** en cada endpoint: paciente, médico o administrador.
* **HTTPS forzado** con HSTS y cabeceras de seguridad en el sitio web (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy`).
* **Cabeceras de proxy de confianza:** la API toma la IP y el esquema reales del cliente solo de los saltos de proxy de confianza configurados, de modo que una IP falsificada por el cliente no se acepta.
* **Secretos fuera del repositorio:** claves y cadenas de conexión llegan por la configuración del entorno, y la API no arranca si falta alguna o es inválida.

## Tecnologías

| Área                  | Tecnologías                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Frontend              | Angular 22, TypeScript 6, RxJS 7.8, componentes standalone y signals, sin librerías de UI                  |
| Backend               | C# 12, .NET 8, ASP.NET Core Web API, FluentValidation 12, Serilog                                          |
| Datos                 | PostgreSQL 17, Entity Framework Core 8 con Npgsql                                                          |
| Reportes              | PDFsharp-MigraDoc (PDF), ClosedXML (Excel), DocumentFormat.OpenXml (Word)                                  |
| Infraestructura       | Docker, Netlify, Render, Supabase, GitHub Actions                                                          |
| Servicios externos    | Mailjet (correo por SMTP, con MailKit), Abstract API (verificación de correo y teléfono, feriados), FormSubmit |
| Calidad               | xUnit, NSubstitute, Shouldly, Reqnroll, Testcontainers, NetArchTest, Vitest                                |

## Calidad

El sistema se valida en varios niveles: pruebas unitarias del dominio, los casos de uso, los validadores y los servicios; pruebas de integración contra una base PostgreSQL real que aplica los mismos scripts de producción; pruebas de aceptación BDD escritas en Gherkin, en español, que describen el comportamiento esperado de cada funcionalidad; pruebas de arquitectura que vigilan las reglas de dependencia entre capas; y pruebas del cliente web. En cada pull request, GitHub Actions compila la solución con las advertencias tratadas como errores, ejecuta las pruebas del backend y del cliente, y publica los resultados y la cobertura de código. Un cambio solo se integra cuando todo termina en verde.

## Infraestructura

| Pieza             | Plataforma | Función                                                                                           |
| ----------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| Cliente web       | Netlify    | Sirve la aplicación Angular y reenvía las peticiones `/api` a la API, de modo que el navegador trabaja siempre en un único origen |
| API REST          | Render     | Contenedor Docker con la API y los procesos automáticos en segundo plano                          |
| Base de datos     | Supabase   | PostgreSQL administrado, creado a partir de scripts versionados                                   |

La API expone un chequeo de vida en `/health`, sin dependencias, que usa el servicio de alojamiento para vigilar el contenedor sin abrir conexiones a la base de datos.

## Equipo

Desarrollado por:

* [Cristofer Luciano](https://github.com/CristoferLucianoDev)
* [Diego Mendez](https://github.com/Dieguittoxxx)
* [José Nuñez](https://github.com/JoseNunez1108)
* [Stanley Abreu](https://github.com/StanleyCM)

---

<div align="center">

SGCM · Sistema de Gestión de Citas Médicas

</div>
