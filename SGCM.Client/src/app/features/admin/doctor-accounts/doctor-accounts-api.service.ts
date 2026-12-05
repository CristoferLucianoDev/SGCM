import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DOCTOR_ACCOUNTS_API } from '../../../core/http/api-paths';
import { DoctorAccount } from '../admin.models';

/** Alta de cuentas de médico: el siguiente número de la serie o el correo que indique el administrador. */
@Injectable({ providedIn: 'root' })
export class DoctorAccountsApiService {
  private readonly http = inject(HttpClient);

  /** Crea el siguiente médico de la serie (medicoN@sgcm.com.do); el servidor decide el número. */
  createAutomatic(): Observable<DoctorAccount> {
    return this.http.post<DoctorAccount>(DOCTOR_ACCOUNTS_API.automatic, {});
  }

  /** Crea un médico con el correo indicado; el servidor genera la contraseña temporal. */
  createManual(email: string): Observable<DoctorAccount> {
    return this.http.post<DoctorAccount>(DOCTOR_ACCOUNTS_API.manual, { email: email.trim() });
  }
}
