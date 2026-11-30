using SGCM.Data.Application.Abstractions.Messaging;

namespace SGCM.Data.Application.Scheduling.Queries.GetSchedulingRules;

/// <summary>Reglas de la agenda que la web muestra al paciente y al médico. No depende de ningún usuario.</summary>
public sealed record GetSchedulingRulesQuery : IQuery<SchedulingRulesDto>;
