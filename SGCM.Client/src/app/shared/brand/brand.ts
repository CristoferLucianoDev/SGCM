import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Marca del SGCM: logotipo y nombre. Con `link` lleva al inicio público. */
@Component({
  selector: 'app-brand',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './brand.html',
  styleUrl: './brand.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Brand {
  /** Muestra el subtítulo "Gestión de citas médicas" bajo el nombre. */
  readonly subtitle = input(true);
  readonly link = input(true);
  /** Sobre fondo oscuro el logotipo se invierte: marca blanca con símbolo verde. */
  readonly inverted = input(false);
}
