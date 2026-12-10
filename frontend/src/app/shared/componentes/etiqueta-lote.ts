import { Component, computed, input } from '@angular/core';
import { Lote } from '../../core/models';
import { diasHasta, dinero, formatoFecha, nombreEstado } from '../../core/formato';

/** Un lote dibujado como la etiqueta lateral de una caja de medicamento, con su sello de caducidad. */
@Component({
  selector: 'app-etiqueta-lote',
  template: `
    @let l = lote();
    <div class="franja"></div>
    <p class="producto">{{ l.nombreProducto }}</p>
    <dl>
      <div><dt>Lote</dt><dd class="codigo">{{ l.codigoLote }}</dd></div>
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
      display: grid; gap: 0.4rem; background: var(--superficie); color: var(--tinta);
      border: 1px solid var(--linea); border-radius: var(--r-etiqueta); padding: 0 0.9rem 0.8rem; text-align: left;
      transition: border-color var(--rapido), box-shadow var(--rapido), transform var(--rapido);
      --acento: var(--primario);
    }
    :host(.POR_CADUCAR) { --acento: var(--alerta); }
    :host(.VENCIDO) { --acento: var(--peligro); }
    :host(.AGOTADO) { --acento: var(--neutro); }
    .franja { height: 6px; margin: 0 -0.9rem 0.45rem; background: var(--acento); border-radius: var(--r-etiqueta) var(--r-etiqueta) 0 0; }
    .producto { font-family: var(--f-titulo); font-weight: 700; font-size: 1.08rem; line-height: 1.2; letter-spacing: -0.01em; }
    dl { margin: 0; display: grid; border-top: 2px solid var(--tinta); }
    dl div { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.22rem 0; border-bottom: 1px solid var(--linea-suave); font-size: var(--t-xs); }
    dt { color: var(--tinta-2); }
    dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
    dd.codigo { font-variant-numeric: normal; letter-spacing: -0.01em; overflow: hidden; text-overflow: ellipsis; }
    dl div { min-width: 0; }
    .cad { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.35rem 0.5rem; margin-top: 0.2rem; }
    .sello-cad {
      font: 700 0.9rem var(--f-titulo); color: var(--acento); letter-spacing: -0.01em;
      border: 2px solid var(--acento); border-radius: 5px; padding: 0.05rem 0.45rem; transform: rotate(-2deg);
    }
    .aviso { font-size: var(--t-xs); font-weight: 600; color: var(--acento); }
    :host(.compacta) { padding: 0 0.7rem 0.6rem; gap: 0.25rem; }
    :host(.compacta) .franja { margin: 0 -0.7rem 0.3rem; height: 4px; }
    :host(.compacta) .producto { font-size: 0.98rem; }
    :host(.compacta) .sello-cad { font-size: 0.82rem; }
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
