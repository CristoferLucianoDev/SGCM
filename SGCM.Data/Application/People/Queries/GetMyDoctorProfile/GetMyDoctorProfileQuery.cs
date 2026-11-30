using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.People.Queries.GetMyDoctorProfile;

/// <summary>
/// Pide el perfil del médico autenticado. No lleva parámetros: el médico sale siempre de la sesión.
/// </summary>
public sealed record GetMyDoctorProfileQuery : IQuery<MyDoctorProfileDto>;
