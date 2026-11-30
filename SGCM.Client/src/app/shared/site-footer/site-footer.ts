import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Brand } from '../brand/brand';

/** Pie de página con los enlaces para pacientes, médicos, ayuda y legales. */
@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, Brand],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  protected readonly repositoryUrl = 'https://github.com/CristoferLucianoDev/SGCM';
  protected readonly year = new Date().getFullYear();
}
