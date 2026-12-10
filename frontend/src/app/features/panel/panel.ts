import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Lote, Resumen, Venta } from '../../core/models';
import { aFecha, dinero, formatoFechaHora, hoyIso } from '../../core/formato';
import { EtiquetaLote } from '../../shared/componentes/etiqueta-lote';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

interface Repisa { clave: string; titulo: string; detalle: string; lotes: Lote[]; vencida?: boolean; }

const mes = new Intl.DateTimeFormat('es-MX', { month: 'long' });
const anio = new Intl.DateTimeFormat('es-MX', { year: 'numeric' });
const hoyLargo = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

@Component({
  selector: 'app-panel',
  imports: [RouterLink, EtiquetaLote, Esqueleto, Vacio],
  template: `
    <header class="cabecera">
      <div>
        <h1>{{ saludo() }}</h1>
        <p>{{ hoy }}. Esto es lo que pasa hoy en el mostrador y en el anaquel.</p>
      </div>
      <div class="acciones">
        <a class="btn" routerLink="/venta">Registrar venta</a>
      </div>
    </header>

    @if (resumen(); as r) {
      <section class="cifras" aria-label="Resumen del día">
        <div><span class="valor cifra">{{ dinero(r.ingresoHoy) }}</span><span class="tenue">vendido hoy en {{ r.ventasHoy }} {{ r.ventasHoy === 1 ? 'venta' : 'ventas' }}</span></div>
        <div><span class="valor cifra">{{ dinero(r.ingresoMes) }}</span><span class="tenue">en el mes, {{ r.ventasMes }} {{ r.ventasMes === 1 ? 'venta' : 'ventas' }}</span></div>
        <a routerLink="/lotes" [queryParams]="{ ver: 'por-caducar' }" class="alerta ambar" [class.cero]="!r.lotesPorCaducar">
          <span class="valor cifra">{{ r.lotesPorCaducar }}</span><span>lotes por caducar</span>
        </a>
        <a routerLink="/lotes" [queryParams]="{ ver: 'vencidos' }" class="alerta rojo" [class.cero]="!r.lotesVencidos">
          <span class="valor cifra">{{ r.lotesVencidos }}</span><span>lotes vencidos</span>
        </a>
        <a routerLink="/lotes" [queryParams]="{ ver: 'agotados' }" class="alerta gris" [class.cero]="!r.lotesAgotados">
          <span class="valor cifra">{{ r.lotesAgotados }}</span><span>lotes agotados</span>
        </a>
      </section>
    } @else {
      <app-esqueleto tipo="cifras" [filas]="5" etiqueta="resumen del día" class="bloque" />
    }

    <section class="anaquel-sec" aria-labelledby="t-anaquel">
      <div class="sec-cab">
        <h2 id="t-anaquel">Anaquel de caducidades</h2>
        <p class="tenue">Cada lote con piezas, acomodado según el mes en que caduca. Vende primero lo de la izquierda.</p>
      </div>
      @if (cargando()) {
        <app-esqueleto tipo="etiquetas" [filas]="4" etiqueta="anaquel de caducidades" />
      } @else if (repisas().length === 0) {
        <app-vacio titulo="El anaquel está vacío" texto="No hay lotes con piezas en existencia. Registra la mercancía que llega para empezar a vender.">
          @if (auth.esAdmin()) { <a class="btn" routerLink="/lotes">Registrar lote</a> }
        </app-vacio>
      } @else {
        <div class="anaquel" tabindex="0" aria-label="Lotes por mes de caducidad">
          @for (r of repisas(); track r.clave) {
            <div class="repisa" [class.vencida]="r.vencida">
              <div class="repisa-cab">
                <h3>{{ r.titulo }}</h3>
                <span class="tenue">{{ r.detalle }}</span>
              </div>
              <div class="repisa-lotes">
                @for (l of r.lotes; track l.idLote) {
                  <app-etiqueta-lote [lote]="l" [compacta]="true" />
                } @empty {
                  <p class="hueco">Nada caduca este mes</p>
                }
              </div>
            </div>
          }
        </div>
      }
    </section>

    @defer (on viewport) {
      <section aria-labelledby="t-recientes">
        <div class="sec-cab fila">
          <h2 id="t-recientes">Últimas ventas</h2>
          <a routerLink="/ventas">Ver todas las ventas</a>
        </div>
        @if (recientes().length) {
          <div class="tabla-marco">
            <table>
              <thead><tr><th>Folio</th><th>Fecha</th><th>Cliente</th><th>Atendió</th><th class="num">Total</th></tr></thead>
              <tbody>
                @for (v of recientes(); track v.idVenta) {
                  <tr>
                    <td class="cifra">{{ v.idVenta }}</td>
                    <td class="sin-corte">{{ fechaHora(v.fechaHora) }}</td>
                    <td>{{ v.nombreCliente || 'Público general' }}</td>
                    <td>{{ v.nombreEmpleado }}</td>
                    <td class="num cifra">{{ dinero(v.totalVenta) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!cargando()) {
          <app-vacio ilustracion="ticket" titulo="Todavía no hay ventas" texto="La primera venta que registres aparecerá aquí." />
        }
      </section>
    } @placeholder {
      <app-esqueleto [columnas]="5" [filas]="3" etiqueta="últimas ventas" />
    }
  `,
  styles: `
    section, .bloque { display: block; margin-bottom: 2.5rem; }
    .cifras {
      display: grid; grid-template-columns: 1.3fr 1.3fr repeat(3, 1fr); gap: 0; overflow: hidden;
      background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel);
    }
    .cifras > * { display: grid; align-content: start; gap: 0.2rem; padding: 1.2rem 1.3rem; border-left: 1px solid var(--linea-suave); text-decoration: none; color: var(--tinta); }
    .cifras > :first-child { border-left: 0; background: var(--primario); color: #fff; }
    .cifras > :first-child .tenue { color: #d5efe9; }
    .valor { font-family: var(--f-titulo); font-size: var(--t-xl); font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; }
    .alerta { border-top: 4px solid transparent; }
    .alerta span:last-child { font-weight: 600; font-size: var(--t-xs); }
    .alerta { transition: background var(--rapido); }
    .alerta.ambar { border-top-color: var(--alerta); } .alerta.ambar .valor { color: var(--alerta); }
    .alerta.rojo { border-top-color: var(--peligro); } .alerta.rojo .valor { color: var(--peligro); }
    .alerta.gris { border-top-color: var(--neutro); }
    .alerta.cero { border-top-color: transparent; } .alerta.cero .valor { color: var(--tinta-2); }
    .alerta:hover { background: var(--fondo); }

    .sec-cab { margin-bottom: 0.9rem; display: grid; gap: 0.2rem; }
    .sec-cab.fila { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }

    .anaquel {
      display: grid; grid-auto-flow: column; grid-auto-columns: minmax(205px, 1fr);
      overflow-x: auto; padding-bottom: 0.5rem; background: #eaf1ef; border-radius: var(--r-panel);
      border: 1px solid var(--linea);
    }
    .repisa { display: grid; grid-template-rows: auto 1fr; border-right: 1px dashed var(--linea); min-height: 260px; }
    .repisa:last-child { border-right: 0; }
    .repisa-cab { padding: 0.75rem 0.8rem 0.5rem; display: grid; }
        .repisa-cab span { font-size: var(--t-xs); }
    .repisa.vencida { background: repeating-linear-gradient(135deg, #fdeae8 0 10px, #fadad7 10px 20px); }
    .repisa.vencida h3 { color: var(--peligro); }
    .repisa-lotes {
      display: flex; flex-direction: column; justify-content: flex-end; gap: 0.5rem;
      padding: 0.5rem 0.7rem 0.6rem; border-bottom: 8px solid #a9c7bf;
      box-shadow: 0 6px 0 -2px #cfe0db;
    }
    .hueco { font-size: var(--t-xs); color: var(--tinta-2); padding: 0.5rem 0; }

    @media (max-width: 980px) {
      .cifras { grid-template-columns: 1fr 1fr; }
      .cifras > * { border-left: 0; border-top: 1px solid var(--linea-suave); }
      .cifras > :nth-child(-n+2) { border-top: 0; }
      .alerta { border-top-width: 4px; }
    }
  `,
})
export class Panel {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly dinero = dinero;
  protected readonly fechaHora = formatoFechaHora;
  protected readonly hoy = (() => { const t = hoyLargo.format(new Date()); return t[0].toUpperCase() + t.slice(1); })();

  protected readonly cargando = signal(true);
  protected readonly resumen = signal<Resumen | null>(null);
  private readonly lotes = signal<Lote[]>([]);
  private readonly ventas = signal<Venta[]>([]);

  protected readonly saludo = computed(() => {
    const h = new Date().getHours();
    const nombre = (this.auth.usuario()?.nombreEmpleado || this.auth.usuario()?.username || '').split(' ')[0];
    const s = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    return nombre ? `${s}, ${nombre}` : s;
  });

  protected readonly recientes = computed(() =>
    [...this.ventas()].sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)).slice(0, 5));

  /** Agrupa los lotes con piezas por mes de caducidad: vencidos, los próximos 12 meses y después. */
  protected readonly repisas = computed<Repisa[]>(() => {
    const conPiezas = this.lotes().filter(l => l.stockActual > 0)
      .sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad));
    if (!conPiezas.length) return [];
    const hoy = hoyIso();
    const base = aFecha(hoy);
    const repisas: Repisa[] = [];
    const vencidos = conPiezas.filter(l => l.fechaCaducidad < hoy);
    if (vencidos.length) repisas.push({ clave: 'v', titulo: 'Vencidos', detalle: 'Retirar del anaquel', lotes: vencidos, vencida: true });
    for (let i = 0; i < 12; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
      const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const lotes = conPiezas.filter(l => l.fechaCaducidad >= hoy && l.fechaCaducidad.startsWith(clave));
      repisas.push({ clave, titulo: i === 0 ? 'Este mes' : capital(mes.format(d)), detalle: i === 0 ? mes.format(d) + ' ' + anio.format(d) : anio.format(d), lotes });
    }
    const limite = new Date(base.getFullYear(), base.getMonth() + 12, 1);
    const despues = conPiezas.filter(l => aFecha(l.fechaCaducidad) >= limite);
    if (despues.length) repisas.push({ clave: 'd', titulo: 'Más adelante', detalle: 'Un año o más', lotes: despues });
    // Se ocultan los meses vacíos del final para no alargar el anaquel sin necesidad.
    while (repisas.length > 1 && repisas[repisas.length - 1].lotes.length === 0) repisas.pop();
    return repisas;
  });

  constructor() {
    forkJoin({
      resumen: this.api.get<Resumen>('/api/reportes/resumen'),
      lotes: this.api.get<Lote[]>('/api/lotes'),
      ventas: this.api.get<Venta[]>('/api/ventas'),
    }).subscribe({
      next: r => { this.resumen.set(r.resumen); this.lotes.set(r.lotes); this.ventas.set(r.ventas); this.cargando.set(false); },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }
}

const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
