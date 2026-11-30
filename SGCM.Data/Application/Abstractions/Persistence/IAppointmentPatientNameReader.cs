namespace SGCM.Data.Application.Abstractions.Persistence;

/// <summary>Lee el nombre del paciente de un conjunto de citas, para mostrarlo en avisos al médico.</summary>
public interface IAppointmentPatientNameReader
{
    /// <summary>
    /// Nombre completo del paciente de cada cita. Una cita que no existe no aparece en el resultado; sin ids
    /// devuelve un diccionario vacío sin consultar la base.
    /// </summary>
    /// <param name="appointmentIds">Ids de las citas.</param>
    /// <param name="cancellationToken">Token de cancelación.</param>
    /// <returns>El nombre completo del paciente, por id de cita.</returns>
    Task<IReadOnlyDictionary<int, string>> GetPatientNamesAsync(
        IReadOnlyCollection<int> appointmentIds, CancellationToken cancellationToken);
}
