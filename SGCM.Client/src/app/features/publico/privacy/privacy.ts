import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicHeader } from '../../../shared/public-header/public-header';
import { SiteFooter } from '../../../shared/site-footer/site-footer';

/** Política de privacidad. */
@Component({
  selector: 'app-privacy',
  imports: [RouterLink, PublicHeader, SiteFooter],
  templateUrl: './privacy.html',
  styleUrl: '../legal.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPage {}
