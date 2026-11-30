/** Configuración del cliente que cambia entre despliegues; no contiene secretos. */
export const environment = {
  /**
   * Endpoint de FormSubmit del formulario "Reportar un problema". El valor debe ser el alias aleatorio que FormSubmit
   * entrega al activar el formulario (por ejemplo `https://formsubmit.co/ajax/<alias-aleatorio>`), no un correo
   * visible: así la dirección de destino no queda expuesta en el código ni en el navegador.
   */
  reportProblemEndpoint: 'https://formsubmit.co/ajax/REEMPLAZAR-CON-EL-ALIAS-DE-FORMSUBMIT',
} as const;
