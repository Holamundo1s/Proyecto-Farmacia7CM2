const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const fecha = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
const fechaHora = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const mesAnio = new Intl.DateTimeFormat('es-MX', { month: 'short', year: 'numeric' });

export const dinero = (v: number | null | undefined) => (v == null ? '' : moneda.format(v));

/** Las fechas sin hora (yyyy-MM-dd) se leen como fecha local para no recorrer el día. */
export function aFecha(v: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T00:00:00') : new Date(v);
}
export const formatoFecha = (v: string | null | undefined) => (v ? fecha.format(aFecha(v)) : '');
export const formatoFechaHora = (v: string | null | undefined) => (v ? fechaHora.format(aFecha(v)) : '');
export const formatoMes = (v: string) => mesAnio.format(aFecha(v));

export function hoyIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function diasHasta(v: string): number {
  return Math.round((aFecha(v).getTime() - aFecha(hoyIso()).getTime()) / 86_400_000);
}

export const nombreEstado: Record<string, string> = {
  VIGENTE: 'Vigente', POR_CADUCAR: 'Por caducar', VENCIDO: 'Vencido', AGOTADO: 'Agotado',
};
