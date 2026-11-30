import { CatalogItem } from '../../../shared/catalogs/catalog.models';

/** Especialidad del médico y si sigue activa en el catálogo. */
export interface DoctorSpecialty extends CatalogItem {
  readonly isActive: boolean;
}

/** Perfil del médico autenticado (GET /api/doctors/me/profile). */
export interface MyDoctorProfile {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly licenseNumber: string;
  readonly phoneNumber: string;
  readonly province: CatalogItem;
  readonly municipality: CatalogItem;
  readonly addressLine: string;
  readonly consultationFee: number;
  readonly yearsOfExperience: number;
  readonly biography: string;
  readonly specialties: readonly DoctorSpecialty[];
}

/** Datos editables del perfil, con los tipos que envía la API. */
export interface DoctorProfileUpdate {
  readonly phoneNumber: string;
  readonly provinceId: number;
  readonly municipalityId: number;
  readonly addressLine: string;
  readonly consultationFee: number;
  readonly yearsOfExperience: number;
  readonly biography: string;
}
