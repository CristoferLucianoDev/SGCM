namespace SGCM.Data.Application.Messaging;

/// <summary>
/// Texto seguro para el asunto de un correo. El asunto viaja como encabezado, así que un salto de línea o una
/// tabulación escritos en un valor lo partirían o romperían el formato del encabezado.
/// </summary>
public static class SubjectText
{
    /// <summary>
    /// Quita los caracteres de control (CR, LF, tabulaciones y los demás de la categoría Cc). Se quitan en vez de
    /// sustituirse para no añadir espacios que el texto escrito no tenía.
    /// </summary>
    /// <param name="value">Valor que se va a incluir en el asunto.</param>
    /// <returns>El mismo texto sin caracteres de control.</returns>
    public static string RemoveControlCharacters(string value)
    {
        ArgumentNullException.ThrowIfNull(value);

        return new string(value.Where(character => !char.IsControl(character)).ToArray());
    }
}
