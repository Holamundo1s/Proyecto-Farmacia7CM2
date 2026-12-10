import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Lote, Medicamento, Resumen, Venta } from '../../core/models';
import { STOCK_BAJO, armarProductos } from '../../core/inventario';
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
        <p>{{ hoy }}. {{ auth.esAdmin() ? 'Cómo va el negocio hoy y qué necesita atención en el anaquel.' : 'Lo que conviene revisar en el anaquel antes de atender.' }}</p>
      </div>
      <div class="acciones">
        <a class="btn" routerLink="/venta">{{ auth.esAdmin() ? 'Registrar venta' : 'Ir al mostrador' }}</a>
      </div>
    </header>

    @if (resumen(); as r) {
      <section class="cifras" [class.mostrador]="!auth.esAdmin()" aria-label="Resumen del día">
        @if (auth.esAdmin()) {
          <div><span class="valor cifra">{{ dinero(r.ingresoHoy) }}</span><span class="tenue">vendido hoy en {{ r.ventasHoy }} {{ r.ventasHoy === 1 ? 'venta' : 'ventas' }}</span></div>
          <div><span class="valor cifra">{{ dinero(r.ingresoMes) }}</span><span class="tenue">en el mes, ticket promedio {{ dinero(r.ventasMes ? r.ingresoMes / r.ventasMes : 0) }}</span></div>
        } @else {
          <a routerLink="/medicamentos" class="alerta ambar" [class.cero]="!stockBajo().length">
            <span class="valor cifra">{{ stockBajo().length }}</span><span>productos con stock bajo</span>
          </a>
        }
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

    @if (!cargando()) {
      <div class="dos-col" [class.una]="!auth.esAdmin()">
        @if (auth.esAdmin()) {
          <section aria-labelledby="t-top" class="tarjeta">
            <div class="sec-cab"><h2 id="t-top">Lo más vendido del mes</h2><p class="tenue">Importe cobrado por producto, de los tickets de este mes.</p></div>
            @if (masVendidos().length) {
              <ol class="ranking">
                @for (p of masVendidos(); track p.nombre) {
                  <li>
                    <span class="r-nombre">{{ p.nombre }}<small class="tenue">{{ p.piezas }} {{ p.piezas === 1 ? 'pieza' : 'piezas' }}</small></span>
                    <span class="r-barra" aria-hidden="true"><span [style.width.%]="p.importe / masVendidos()[0].importe * 100"></span></span>
                    <span class="cifra r-importe">{{ dinero(p.importe) }}</span>
                  </li>
                }
              </ol>
            } @else {
              <p class="tenue">Todavía no hay ventas este mes.</p>
            }
          </section>
        }
        <section aria-labelledby="t-bajo" class="tarjeta">
          <div class="sec-cab"><h2 id="t-bajo">Por surtir</h2><p class="tenue">Productos con {{ stockBajo_ }} piezas vigentes o menos.</p></div>
          @if (stockBajo().length) {
            <ul class="surtir">
              @for (p of stockBajo(); track p.med.idMedicamento) {
                <li>
                  <span>{{ p.med.nombreProducto }}<small class="tenue">{{ p.med.presentacion }}</small></span>
                  <span class="sello {{ p.piezas ? 'bajo' : 'agotado' }}">{{ p.piezas ? p.piezas + ' pzas' : 'Agotado' }}</span>
                </li>
              }
            </ul>
          } @else {
            <p class="tenue">Todo el catálogo tiene existencias suficientes.</p>
          }
        </section>
      </div>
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

    @if (auth.esAdmin()) {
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

    .cifras.mostrador { grid-template-columns: repeat(4, 1fr); }
    .cifras.mostrador > :first-child { background: var(--superficie); color: var(--tinta); }
    .dos-col { display: grid; grid-template-columns: 1.2fr 1fr; gap: 1.25rem; margin-bottom: 2.5rem; }
    .dos-col.una { grid-template-columns: 1fr; }
    .dos-col section { margin-bottom: 0; }
    .tarjeta { background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel); padding: 1.15rem 1.25rem; box-shadow: var(--sombra-1); }
    .ranking { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.65rem; counter-reset: r; }
    .ranking li { display: grid; grid-template-columns: minmax(0, 11rem) 1fr auto; gap: 0.75rem; align-items: center; }
    .r-nombre, .surtir span:first-child { display: grid; font-weight: 600; min-width: 0; }
    .r-nombre small, .surtir small { font-weight: 400; font-size: 0.8rem; }
    .r-barra { height: 10px; background: var(--neutro-claro); border-radius: 999px; overflow: hidden; }
    .r-barra span { display: block; height: 100%; background: var(--primario); border-radius: inherit; }
    .r-importe { font-weight: 700; }
    .surtir { list-style: none; margin: 0; padding: 0; display: grid; }
    .surtir li { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.55rem 0; border-bottom: 1px solid var(--linea-suave); }
    .surtir li:last-child { border-bottom: 0; }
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
      .cifras, .cifras.mostrador { grid-template-columns: 1fr 1fr; }
      .dos-col { grid-template-columns: 1fr; }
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
  private readonly meds = signal<Medicamento[]>([]);
  protected readonly stockBajo_ = STOCK_BAJO;

  /** Productos con pocas piezas vigentes, del más escaso al menos. */
  protected readonly stockBajo = computed(() => armarProductos(this.meds(), this.lotes())
    .filter(p => p.piezas <= STOCK_BAJO).sort((a, b) => a.piezas - b.piezas));

  /** Importe vendido por producto en el mes en curso (sólo administrador). */
  protected readonly masVendidos = computed(() => {
    const mes = hoyIso().slice(0, 7);
    const suma = new Map<string, { nombre: string; importe: number; piezas: number }>();
    for (const v of this.ventas().filter(x => x.fechaHora.startsWith(mes))) {
      for (const p of v.partidas) {
        const a = suma.get(p.nombreProducto) ?? { nombre: p.nombreProducto, importe: 0, piezas: 0 };
        a.importe += p.subtotal; a.piezas += p.cantidad;
        suma.set(p.nombreProducto, a);
      }
    }
    return [...suma.values()].sort((a, b) => b.importe - a.importe).slice(0, 5);
  });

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
      meds: this.api.get<Medicamento[]>('/api/medicamentos'),
      // El empleado no ve importes de ventas: no se piden.
      ventas: this.auth.esAdmin() ? this.api.get<Venta[]>('/api/ventas') : of([] as Venta[]),
    }).subscribe({
      next: r => { this.resumen.set(r.resumen); this.lotes.set(r.lotes); this.meds.set(r.meds); this.ventas.set(r.ventas); this.cargando.set(false); },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }
}

const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
