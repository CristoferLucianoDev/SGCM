import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicHeader } from '../../../shared/public-header/public-header';
import { SiteFooter } from '../../../shared/site-footer/site-footer';

/** Términos y condiciones del servicio. */
@Component({
  selector: 'app-terms',
  imports: [RouterLink, PublicHeader, SiteFooter],
  templateUrl: './terms.html',
  styleUrl: '../legal.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsPage {}
