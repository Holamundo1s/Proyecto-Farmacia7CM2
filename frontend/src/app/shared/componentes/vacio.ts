import { Component, input } from '@angular/core';

/** Estado vacío con una ilustración sencilla y una salida clara (se proyecta el botón de acción). */
@Component({
  selector: 'app-vacio',
  template: `
    <svg viewBox="0 0 120 96" aria-hidden="true" class="ilus">
      @switch (ilustracion()) {
        @case ('busqueda') {
          <circle cx="52" cy="44" r="24" class="trazo" /><line x1="70" y1="62" x2="92" y2="84" class="trazo grueso" />
          <line x1="42" y1="44" x2="62" y2="44" class="trazo suave" />
        }
        @case ('documento') {
          <path d="M34 12h36l18 18v54H34z" class="relleno trazo" /><path d="M70 12v18h18" class="trazo" />
          <line x1="44" y1="48" x2="78" y2="48" class="trazo suave" /><line x1="44" y1="60" x2="78" y2="60" class="trazo suave" /><line x1="44" y1="72" x2="64" y2="72" class="trazo suave" />
        }
        @case ('ticket') {
          <path d="M36 10h48v76l-8-6-8 6-8-6-8 6-8-6-8 6z" class="relleno trazo" />
          <line x1="46" y1="30" x2="74" y2="30" class="trazo suave" /><line x1="46" y1="42" x2="74" y2="42" class="trazo suave" /><line x1="46" y1="56" x2="64" y2="56" class="trazo" />
        }
        @default {
          <rect x="30" y="30" width="60" height="50" rx="6" class="relleno trazo" />
          <rect x="24" y="18" width="72" height="14" rx="5" class="tapa trazo" />
          <path d="M54 48h12M60 42v12" class="trazo cruz" />
        }
      }
    </svg>
    <p class="titulo">{{ titulo() }}</p>
    @if (texto()) { <p class="texto">{{ texto() }}</p> }
    <div class="accion"><ng-content /></div>
  `,
  styles: `
    :host { display: grid; justify-items: center; text-align: center; gap: 0.4rem; padding: 2.25rem 1rem 2.5rem; }
    .ilus { width: 112px; height: 90px; margin-bottom: 0.5rem; }
    .trazo { fill: none; stroke: #9fb8b1; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .trazo.suave { stroke: #c7d6d1; }
    .trazo.grueso { stroke-width: 6; }
    .relleno { fill: var(--superficie); }
    .tapa { fill: var(--primario-claro); }
    .cruz { stroke: var(--primario); }
    .titulo { font-family: var(--f-titulo); font-weight: 700; font-size: var(--t-m); }
    .texto { color: var(--tinta-2); max-width: 46ch; }
    .accion:not(:empty) { margin-top: 0.75rem; }
  `,
})
export class Vacio {
  readonly titulo = input.required<string>();
  readonly texto = input('');
  readonly ilustracion = input<'caja' | 'busqueda' | 'documento' | 'ticket'>('caja');
}
