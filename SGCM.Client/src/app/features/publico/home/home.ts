import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicHeader } from '../../../shared/public-header/public-header';
import { SiteFooter } from '../../../shared/site-footer/site-footer';
import { SkeletonRows } from '../../../shared/skeleton/skeleton';
import {
  DOCTORS_MOCK, HOW_IT_WORKS, SEARCH_MUNICIPALITIES, SEARCH_PROVINCES, SEARCH_SPECIALTIES,
} from './home.mock';

/** Inicio público: buscador de médicos y explicación de cómo reservar. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, PublicHeader, SiteFooter, SkeletonRows],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly doctors = DOCTORS_MOCK;
  protected readonly specialties = SEARCH_SPECIALTIES;
  protected readonly provinces = SEARCH_PROVINCES;
  protected readonly municipalities = SEARCH_MUNICIPALITIES;
  protected readonly steps = HOW_IT_WORKS;
  /** Pasará a verdadero mientras dure la búsqueda cuando el listado se conecte a la API. */
  protected readonly loading = signal(false);
}
