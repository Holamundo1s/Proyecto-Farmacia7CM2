import { Lote, Medicamento } from './models';

/** Piezas a partir de las cuales un producto se marca como "Stock bajo". */
export const STOCK_BAJO = 20;

export type NivelStock = 'disponible' | 'bajo' | 'agotado';

export function nivelStock(piezas: number): NivelStock {
  return piezas <= 0 ? 'agotado' : piezas <= STOCK_BAJO ? 'bajo' : 'disponible';
}

export const textoNivel: Record<NivelStock, string> = {
  disponible: 'Stock disponible', bajo: 'Stock bajo', agotado: 'Agotado',
};

/**
 * Regla de negocio: en México los antibióticos sólo se venden con receta médica.
 * La base de datos no guarda el dato por producto, así que se deriva de la categoría.
 */
export function requiereReceta(nombreCategoria: string | null | undefined): boolean {
  return /antibi[oó]tic/i.test(nombreCategoria ?? '');
}

/** Un lote se puede vender si tiene piezas y no ha vencido. */
export function vendible(l: Lote): boolean {
  return l.stockActual > 0 && l.estado !== 'VENCIDO';
}

/** Lotes vendibles de un producto, primero los que caducan antes (FEFO). */
export function lotesFefo(lotes: Lote[], idMedicamento: number): Lote[] {
  return lotes.filter(l => l.idMedicamento === idMedicamento && vendible(l))
    .sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad));
}

/** Producto listo para el mostrador: datos del catálogo más lo que hay en el anaquel. */
export interface Producto {
  med: Medicamento;
  piezas: number;
  lotes: Lote[];
  proximaCaducidad: string | null;
  receta: boolean;
}

export function armarProductos(meds: Medicamento[], lotes: Lote[]): Producto[] {
  return meds.map(med => {
    const fefo = lotesFefo(lotes, med.idMedicamento);
    return {
      med, lotes: fefo,
      piezas: fefo.reduce((s, l) => s + l.stockActual, 0),
      proximaCaducidad: fefo[0]?.fechaCaducidad ?? null,
      receta: requiereReceta(med.nombreCategoria),
    };
  });
}

/** Quita acentos y mayúsculas para buscar "amoxicilina" con "AMOXI" o "analgesico". */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
