import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DoctorAccountsPage } from './doctor-accounts';

describe('DoctorAccountsPage', () => {
  let fixture: ComponentFixture<DoctorAccountsPage>;
  let http: HttpTestingController;
  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(DoctorAccountsPage);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function submit(): Promise<void> {
    host().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  function conflict(code: string, title: string): void {
    http.expectOne('/api/doctor-accounts/automatic').flush({ title, code }, { status: 409, statusText: 'Conflict' });
  }

  it('muestra en el aviso superior un conflicto de la alta automática, que no tiene campo de correo', async () => {
    const pending = submit();
    conflict('User.EmailAlreadyInUse', 'El correo ya está en uso.');
    await pending;
    fixture.detectChanges();

    expect(host().querySelector('.notice-error')?.textContent).toContain('El correo ya está en uso.');
    expect(host().querySelector('#d-email')).toBeNull();
  });

  it('muestra el agotamiento de números en el aviso superior', async () => {
    const pending = submit();
    conflict('User.AutomaticDoctorNumbersExhausted', 'Ya no quedan números disponibles.');
    await pending;
    fixture.detectChanges();

    expect(host().querySelector('.notice-error')?.textContent).toContain('Ya no quedan números disponibles.');
  });

  it('ubica el correo repetido de la alta manual en el campo del correo', async () => {
    const segments = host().querySelectorAll<HTMLButtonElement>('app-segmented button');
    segments[1].click();
    fixture.detectChanges();
    const input = host().querySelector<HTMLInputElement>('#d-email')!;
    input.value = 'ana@clinica.com';
    input.dispatchEvent(new Event('input'));

    const pending = submit();
    http.expectOne('/api/doctor-accounts/manual').flush(
      { title: 'El correo ya está en uso.', code: 'User.EmailAlreadyInUse' },
      { status: 409, statusText: 'Conflict' },
    );
    await pending;
    fixture.detectChanges();

    expect(host().querySelector('#d-email-err')?.textContent).toContain('El correo ya está en uso.');
    expect(host().querySelector('.notice-error')).toBeNull();
  });

  it('muestra la cuenta creada con su contraseña', async () => {
    const pending = submit();
    http.expectOne('/api/doctor-accounts/automatic').flush({ userId: 3, email: 'medico1@sgcm.com.do', temporaryPassword: 'sgcm#0001' });
    await pending;
    fixture.detectChanges();

    expect(host().textContent).toContain('medico1@sgcm.com.do');
    expect(host().textContent).toContain('sgcm#0001');
  });
});
