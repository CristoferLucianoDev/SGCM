using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.People.Queries.GetMyPatientProfile;

/// <summary>
/// Pide el perfil del paciente autenticado. No lleva parámetros: el paciente sale siempre de la sesión.
/// </summary>
public sealed record GetMyPatientProfileQuery : IQuery<MyPatientProfileDto>;
