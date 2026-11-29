export interface InsurerItem {
  readonly name: string;
  readonly phone: string;
  readonly email: string;
  readonly website: string;
}

/** Proveedores de seguro de ejemplo; se reemplazan por GET /api/insurance-providers. */
export const INSURERS_MOCK: readonly InsurerItem[] = [
  { name: 'ARS Humano', phone: '809-555-2000', email: 'contacto@humano.com.do', website: 'humano.com.do' },
  { name: 'ARS Universal', phone: '809-555-3100', email: 'servicio@universal.com.do', website: 'universal.com.do' },
  { name: 'SeNaSa', phone: '809-555-4400', email: 'info@senasa.gob.do', website: 'senasa.gob.do' },
];
