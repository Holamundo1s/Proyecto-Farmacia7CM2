import { Component, computed, input } from '@angular/core';

/** Marcadores de carga con la forma del contenido que viene (tabla, etiquetas de lote o cifras). */
@Component({
  selector: 'app-esqueleto',
  template: `
    <span class="sr-only" role="status">Cargando {{ etiqueta() }}…</span>
    @switch (tipo()) {
      @case ('etiquetas') {
        <div class="rejilla" aria-hidden="true">
          @for (i of lista(); track i) {
            <div class="etq">
              <div class="b franja"></div>
              <div class="b t70"></div>
              <div class="b t100 fino"></div><div class="b t100 fino"></div><div class="b t100 fino"></div>
              <div class="b t45 sello"></div>
            </div>
          }
        </div>
      }
      @case ('cifras') {
        <div class="cifras" aria-hidden="true">
          @for (i of lista(); track i) { <div><div class="b t60 alto"></div><div class="b t80 fino"></div></div> }
        </div>
      }
      @default {
        <div class="tabla" aria-hidden="true">
          <div class="fila cab">@for (c of columnas(); track c) { <div class="b fino"></div> }</div>
          @for (i of lista(); track i) {
            <div class="fila">@for (c of columnas(); track c) { <div class="b" [style.width.%]="60 + ((i * 7 + c * 13) % 40)"></div> }</div>
          }
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .b {
      height: 0.85rem; border-radius: 6px;
      background: linear-gradient(90deg, #e8eeec 0%, #f4f8f6 45%, #e8eeec 90%);
      background-size: 220% 100%; animation: brillo 1.3s ease-in-out infinite;
    }
    .fino { height: 0.6rem; }
    .alto { height: 1.8rem; }
    .t45 { width: 45%; } .t60 { width: 60%; } .t70 { width: 70%; } .t80 { width: 80%; } .t100 { width: 100%; }
    .tabla { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel); overflow: hidden; }
    .fila { display: grid; grid-template-columns: repeat(var(--cols, 5), 1fr); gap: 1.5rem; padding: 1.05rem 1rem; border-bottom: 1px solid var(--linea-suave); }
    .fila.cab { background: #f9fbfa; }
    .fila:last-child { border-bottom: 0; }
    .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 0.9rem; }
    .etq { display: grid; gap: 0.6rem; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-etiqueta); padding: 0 0.9rem 0.9rem; }
    .franja { height: 6px; margin: 0 -0.9rem 0.3rem; border-radius: var(--r-etiqueta) var(--r-etiqueta) 0 0; }
    .sello { height: 1.4rem; }
    .cifras { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel); }
    .cifras > div { display: grid; gap: 0.6rem; padding: 1.2rem; border-left: 1px solid var(--linea-suave); }
    @keyframes brillo { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  `,
  host: { '[style.--cols]': 'columnasNum()' },
})
export class Esqueleto {
  readonly tipo = input<'tabla' | 'etiquetas' | 'cifras'>('tabla');
  readonly filas = input(5);
  readonly columnasNum = input(5, { alias: 'columnas' });
  readonly etiqueta = input('información');
  protected readonly lista = computed(() => Array.from({ length: this.filas() }, (_, i) => i));
  protected readonly columnas = computed(() => Array.from({ length: this.columnasNum() }, (_, i) => i));
}
