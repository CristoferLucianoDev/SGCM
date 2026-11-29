import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Brand } from '../brand/brand';

/** Encabezado de las páginas públicas: marca y accesos a iniciar sesión y crear cuenta. */
@Component({
  selector: 'app-public-header',
  imports: [RouterLink, Brand],
  templateUrl: './public-header.html',
  styleUrl: './public-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicHeader {}
