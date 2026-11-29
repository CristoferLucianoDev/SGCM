using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace SGCM.Web.Contracts.Scheduling;

/// <summary>Especialidad y filtros de ubicación con los que se buscan horarios libres cuando el paciente no elige médico.</summary>
/// <param name="SpecialtyId">Especialidad de la que se buscan horarios; obligatoria.</param>
/// <param name="ProvinceId">Filtro de provincia de los médicos de la especialidad; opcional.</param>
/// <param name="MunicipalityId">Filtro de municipio de los médicos de la especialidad; opcional.</param>
public sealed record AvailableSlotsBySpecialtyRequest(
    [BindRequired] int SpecialtyId,
    int? ProvinceId = null,
    int? MunicipalityId = null);
