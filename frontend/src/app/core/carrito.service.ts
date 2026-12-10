import { Injectable, computed, signal } from '@angular/core';
import { Lote } from './models';
import { Producto } from './inventario';

export interface LineaCarrito {
  producto: Producto;
  cantidad: number;
  /** Sólo aplica a productos que requieren receta. */
  recetaPresentada: boolean;
}

export interface Reparto { lote: Lote; cantidad: number; }

/** Tasa de IVA de los medicamentos en México (tasa 0 %). */
export const TASA_IVA = 0;

export type ResultadoAgregar = { ok: true; cantidad: number } | { ok: false; motivo: string };

/**
 * Cuenta del mostrador. Vive fuera de la página para que no se pierda al navegar
 * y para que el buscador de la barra superior pueda agregar productos.
 */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly _lineas = signal<LineaCarrito[]>([]);
  readonly lineas = this._lineas.asReadonly();

  readonly vacio = computed(() => this._lineas().length === 0);
  readonly piezas = computed(() => this._lineas().reduce((s, l) => s + l.cantidad, 0));
  readonly subtotal = computed(() => redondear(this._lineas().reduce((s, l) => s + l.producto.med.precio * l.cantidad, 0)));
  readonly iva = computed(() => redondear(this.subtotal() * TASA_IVA));
  readonly total = computed(() => redondear(this.subtotal() + this.iva()));
  /** Líneas que necesitan receta y todavía no se marcó como presentada. */
  readonly recetasPendientes = computed(() => this._lineas().filter(l => l.producto.receta && !l.recetaPresentada));

  cantidadDe(idMedicamento: number): number {
    return this._lineas().find(l => l.producto.med.idMedicamento === idMedicamento)?.cantidad ?? 0;
  }

  agregar(p: Producto, n = 1): ResultadoAgregar {
    const actual = this.cantidadDe(p.med.idMedicamento);
    if (p.piezas === 0) return { ok: false, motivo: `${p.med.nombreProducto} está agotado.` };
    if (actual + n > p.piezas) return { ok: false, motivo: `Sólo hay ${p.piezas} ${p.piezas === 1 ? 'pieza' : 'piezas'} de ${p.med.nombreProducto}.` };
    if (actual) {
      this.editar(p.med.idMedicamento, l => ({ ...l, cantidad: actual + n }));
    } else {
      this._lineas.update(ls => [...ls, { producto: p, cantidad: n, recetaPresentada: false }]);
    }
    return { ok: true, cantidad: actual + n };
  }

  /** Fija la cantidad sin pasar del stock. Devuelve la cantidad que quedó. */
  fijar(idMedicamento: number, valor: number): number {
    const linea = this._lineas().find(l => l.producto.med.idMedicamento === idMedicamento);
    if (!linea) return 0;
    const n = Math.max(1, Math.min(Math.floor(valor) || 1, linea.producto.piezas));
    this.editar(idMedicamento, l => ({ ...l, cantidad: n }));
    return n;
  }

  marcarReceta(idMedicamento: number, presentada: boolean): void {
    this.editar(idMedicamento, l => ({ ...l, recetaPresentada: presentada }));
  }

  quitar(idMedicamento: number): void {
    this._lineas.update(ls => ls.filter(l => l.producto.med.idMedicamento !== idMedicamento));
  }

  vaciar(): void {
    this._lineas.set([]);
  }

  /**
   * Actualiza precios y existencias con datos recién leídos de la API.
   * Si alguien más vendió piezas, ajusta la cantidad al nuevo máximo.
   */
  refrescar(productos: Producto[]): string[] {
    const ajustes: string[] = [];
    const porId = new Map(productos.map(p => [p.med.idMedicamento, p]));
    this._lineas.update(ls => ls.flatMap(l => {
      const p = porId.get(l.producto.med.idMedicamento);
      if (!p || p.piezas === 0) { ajustes.push(`${l.producto.med.nombreProducto} se agotó y salió de la cuenta.`); return []; }
      const cantidad = Math.min(l.cantidad, p.piezas);
      if (cantidad < l.cantidad) ajustes.push(`${p.med.nombreProducto}: sólo quedan ${p.piezas} piezas.`);
      return [{ ...l, producto: p, cantidad }];
    }));
    return ajustes;
  }

  /** De qué lotes salen las piezas: primero el que caduca antes (FEFO). */
  reparto(l: LineaCarrito): Reparto[] {
    let falta = l.cantidad;
    const r: Reparto[] = [];
    for (const lote of l.producto.lotes) {
      if (falta === 0) break;
      const n = Math.min(falta, lote.stockActual);
      r.push({ lote, cantidad: n });
      falta -= n;
    }
    return r;
  }

  /** Cuerpo `partidas` que espera POST /api/ventas: una partida por lote. */
  partidas(): { idLote: number; cantidad: number }[] {
    return this._lineas().flatMap(l => this.reparto(l).map(r => ({ idLote: r.lote.idLote, cantidad: r.cantidad })));
  }

  private editar(idMedicamento: number, cambio: (l: LineaCarrito) => LineaCarrito): void {
    this._lineas.update(ls => ls.map(l => (l.producto.med.idMedicamento === idMedicamento ? cambio(l) : l)));
  }
}

const redondear = (v: number) => Math.round(v * 100) / 100;
