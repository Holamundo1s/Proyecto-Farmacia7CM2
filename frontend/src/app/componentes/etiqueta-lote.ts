import { Component, computed, input } from '@angular/core';
import { Lote } from '../core/models';
import { diasHasta, dinero, formatoFecha, nombreEstado } from '../core/formato';

/** Un lote dibujado como la etiqueta lateral de una caja de medicamento, con su sello de caducidad. */
@Component({
  selector: 'app-etiqueta-lote',
  template: `
    @let l = lote();
    <div class="franja"></div>
    <p class="producto">{{ l.nombreProducto }}</p>
    <dl>
      <div><dt>Lote</dt><dd>{{ l.codigoLote }}</dd></div>
      <div><dt>Piezas</dt><dd>{{ l.stockActual }}</dd></div>
      @if (precio() != null) {
        <div><dt>Precio</dt><dd>{{ precioTexto() }}</dd></div>
      }
    </dl>
    <p class="cad">
      <span class="sello-cad">Cad. {{ caducidad() }}</span>
      <span class="aviso">{{ aviso() }}</span>
    </p>
  `,
  host: { '[class]': '"etiqueta " + lote().estado', '[class.compacta]': 'compacta()' },
  styles: `
    :host {
      display: grid; gap: 0.35rem; background: var(--blanco); color: var(--tinta);
      border: 1px solid var(--linea); border-radius: 4px; padding: 0 0.8rem 0.7rem; text-align: left;
      --acento: var(--verde);
    }
    :host(.POR_CADUCAR) { --acento: var(--ambar); }
    :host(.VENCIDO) { --acento: var(--rojo); }
    :host(.AGOTADO) { --acento: #7d8a85; }
    .franja { height: 6px; margin: 0 -0.8rem 0.35rem; background: var(--acento); border-radius: 3px 3px 0 0; }
    .producto { font-family: var(--f-caja); font-weight: 700; font-size: 1.12rem; line-height: 1.15; }
    dl { margin: 0; display: grid; border-top: 1.5px solid var(--tinta); }
    dl div { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.15rem 0; border-bottom: 1px solid var(--linea-suave); font-size: var(--t-xs); }
    dt { color: var(--tinta-suave); }
    dd { margin: 0; font-family: var(--f-caja); font-weight: 600; font-variant-numeric: tabular-nums; }
    .cad { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.3rem 0.5rem; margin-top: 0.15rem; }
    .sello-cad {
      font-family: var(--f-caja); font-weight: 700; font-size: 0.95rem; color: var(--acento);
      border: 2px solid var(--acento); border-radius: 3px; padding: 0 0.35rem; transform: rotate(-2deg);
    }
    .aviso { font-size: var(--t-xs); font-weight: 700; color: var(--acento); }
    :host(.compacta) { padding: 0 0.6rem 0.5rem; gap: 0.2rem; }
    :host(.compacta) .franja { margin: 0 -0.6rem 0.25rem; height: 4px; }
    :host(.compacta) .producto { font-size: 0.98rem; }
    :host(.compacta) .sello-cad { font-size: 0.85rem; }
  `,
})
export class EtiquetaLote {
  readonly lote = input.required<Lote>();
  readonly precio = input<number | null>(null);
  readonly compacta = input(false);

  protected readonly caducidad = computed(() => formatoFecha(this.lote().fechaCaducidad));
  protected readonly precioTexto = computed(() => dinero(this.precio()));
  protected readonly aviso = computed(() => {
    const l = this.lote();
    if (l.estado === 'AGOTADO') return nombreEstado[l.estado];
    const d = diasHasta(l.fechaCaducidad);
    if (d < 0) return `Venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`;
    if (d === 0) return 'Caduca hoy';
    if (l.estado === 'POR_CADUCAR') return `Faltan ${d} ${d === 1 ? 'día' : 'días'}`;
    return nombreEstado[l.estado];
  });
}
