import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { AuthService } from './auth.service';
import { Rol } from './models';

/**
 * Muestra el bloque sólo para los roles indicados y reacciona si la sesión cambia.
 * Uso: `<button *siRol="'ADMIN'">…</button>` o `*siRol="['ADMIN', 'EMPLEADO']"`.
 */
@Directive({ selector: '[siRol]' })
export class SiRol {
  readonly siRol = input.required<Rol | Rol[]>();

  constructor() {
    const auth = inject(AuthService);
    const plantilla = inject(TemplateRef);
    const vista = inject(ViewContainerRef);
    let visible = false;
    effect(() => {
      const r = this.siRol();
      const permitido = auth.tieneRol(...(Array.isArray(r) ? r : [r]));
      if (permitido && !visible) vista.createEmbeddedView(plantilla);
      if (!permitido && visible) vista.clear();
      visible = permitido;
    });
  }
}
