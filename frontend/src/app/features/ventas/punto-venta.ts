import { Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Cliente, Empleado, Lote, Medicamento, Mensaje, Venta } from '../../core/models';
import { dinero } from '../../core/formato';
import { EtiquetaLote } from '../../shared/componentes/etiqueta-lote';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

interface Partida { lote: Lote; precio: number; cantidad: number; }

@Component({
  selector: 'app-punto-venta',
  imports: [FormsModule, RouterLink, EtiquetaLote, Esqueleto, Vacio],
  template: `
    <header class="cabecera">
      <div>
        <h1>Punto de venta</h1>
        <p>Elige el lote que vas a entregar. Aparecen primero los que caducan antes, para que salgan del anaquel a tiempo.</p>
      </div>
    </header>

    <div class="pos">
      <section class="anaquel" aria-labelledby="t-disp">
        <div class="buscar">
          <h2 id="t-disp" class="sr-only">Lotes disponibles</h2>
          <label class="campo">
            <span>Buscar medicamento o lote</span>
            <input #buscador type="search" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" placeholder="Paracetamol, LOTE-PAR-001…" autocomplete="off" />
          </label>
        </div>
        @if (cargando()) {
          <app-esqueleto tipo="etiquetas" [filas]="6" etiqueta="lotes disponibles" />
        } @else {
          <div class="rejilla">
            @for (l of disponibles(); track l.idLote) {
              <button type="button" class="tomar" (click)="agregar(l)" [disabled]="restante(l) === 0"
                      [attr.aria-label]="'Agregar ' + l.nombreProducto + ', lote ' + l.codigoLote">
                <app-etiqueta-lote [lote]="l" [precio]="precioDe(l)" />
                @if (enCarrito(l); as n) { <span class="en-carrito">{{ n }} en la cuenta</span> }
              </button>
            } @empty {
              <app-vacio class="todo" ilustracion="busqueda" titulo="No hay lotes para vender con esa búsqueda" texto="Los lotes vencidos o sin piezas no aparecen aquí. Revisa el nombre o borra la búsqueda.">@if (busqueda()) { <button class="btn sec" type="button" (click)="busqueda.set('')">Borrar búsqueda</button> }</app-vacio>
            }
          </div>
        }
      </section>

      <aside class="cuenta" aria-labelledby="t-cuenta">
        <div class="ticket">
          <h2 id="t-cuenta">Cuenta</h2>

          @if (partidas().length === 0) {
            <p class="tenue vacia">Toca un lote del anaquel para agregarlo.</p>
          } @else {
            <ul class="lineas">
              @for (p of partidas(); track p.lote.idLote) {
                <li>
                  <div class="linea-txt">
                    <strong>{{ p.lote.nombreProducto }}</strong>
                    <span class="tenue">Lote {{ p.lote.codigoLote }}, {{ dinero(p.precio) }} c/u</span>
                  </div>
                  <div class="cantidad">
                    <button type="button" class="btn sec chico" (click)="cambiar(p, -1)" [attr.aria-label]="'Quitar una pieza de ' + p.lote.nombreProducto">−</button>
                    <input type="number" min="1" [max]="p.lote.stockActual" [ngModel]="p.cantidad" (ngModelChange)="fijar(p, $event)" [attr.aria-label]="'Piezas de ' + p.lote.nombreProducto" />
                    <button type="button" class="btn sec chico" (click)="cambiar(p, 1)" [disabled]="p.cantidad >= p.lote.stockActual" [attr.aria-label]="'Agregar una pieza de ' + p.lote.nombreProducto">+</button>
                  </div>
                  <span class="importe cifra">{{ dinero(p.precio * p.cantidad) }}</span>
                </li>
              }
            </ul>
          }

          <div class="total">
            <span>Total</span>
            <span class="cifra">{{ dinero(total()) }}</span>
          </div>

          <label class="campo">
            <span>Cliente (opcional)</span>
            <select [ngModel]="idCliente()" (ngModelChange)="idCliente.set($event)">
              <option [ngValue]="null">Público general</option>
              @for (c of clientes(); track c.idCliente) { <option [ngValue]="c.idCliente">{{ c.nombreCompleto }}</option> }
            </select>
            @if (cliente(); as c) {
              <small>{{ c.correo ? 'El ticket en PDF se enviará a ' + c.correo : 'Este cliente no tiene correo; el ticket sólo se podrá imprimir.' }}</small>
            } @else {
              <small>¿Cliente nuevo? <a routerLink="/clientes">Regístralo aquí</a> para enviarle su ticket.</small>
            }
          </label>

          @if (necesitaEmpleado()) {
            <label class="campo">
              <span>Atiende</span>
              <select [ngModel]="idEmpleado()" (ngModelChange)="idEmpleado.set($event)">
                <option [ngValue]="null">Elige quién atiende</option>
                @for (e of empleados(); track e.idEmpleado) { <option [ngValue]="e.idEmpleado">{{ e.nombre }} {{ e.apellidos }}</option> }
              </select>
              <small>Tu usuario no está vinculado a un empleado.</small>
            </label>
          } @else {
            <p class="tenue atiende">Atiende: <strong>{{ auth.usuario()?.nombreEmpleado }}</strong></p>
          }

          <div class="botones">
            <button type="button" class="btn grande" (click)="cobrar()" [disabled]="!puedeCobrar() || cobrando()">
              {{ cobrando() ? 'Registrando…' : 'Cobrar ' + dinero(total()) }}
            </button>
            @if (partidas().length) {
              <button type="button" class="btn liso chico" (click)="vaciar()">Vaciar cuenta</button>
            }
          </div>
        </div>
      </aside>
    </div>

    <dialog #dlgListo aria-labelledby="listo-titulo" (close)="venta.set(null)">
      @if (venta(); as v) {
        <div class="dlg-cab">
          <h2 id="listo-titulo">Venta {{ v.idVenta }} registrada</h2>
        </div>
        <div class="dlg-cuerpo">
          <p class="cobrado cifra">{{ dinero(v.totalVenta) }}</p>
          <p>{{ v.partidas.length }} {{ v.partidas.length === 1 ? 'producto' : 'productos' }} para {{ v.nombreCliente || 'público general' }}.
            @if (correoVenta()) { El ticket en PDF va en camino a {{ correoVenta() }}. }
          </p>
        </div>
        <div class="dlg-pie">
          @if (correoVenta()) {
            <button class="btn sec" type="button" (click)="reenviar(v)" [disabled]="enviando()">{{ enviando() ? 'Enviando…' : 'Reenviar ticket' }}</button>
          }
          <button class="btn sec" type="button" (click)="verTicket(v)">Ver ticket PDF</button>
          <button class="btn" type="button" (click)="dlgListo.close()">Nueva venta</button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .pos { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 1.5rem; align-items: start; }
    .buscar { margin-bottom: 1rem; max-width: 420px; }
    .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 0.8rem; }
    .todo { grid-column: 1 / -1; }
    .tomar { all: unset; position: relative; display: grid; cursor: pointer; border-radius: 4px; }
    .tomar:hover app-etiqueta-lote { border-color: var(--primario); box-shadow: 0 10px 24px -10px rgba(15, 118, 110, 0.45); transform: translateY(-2px); }
    .tomar:active app-etiqueta-lote { transform: scale(0.98); }
    .tomar:focus-visible { outline: 3px solid var(--primario); outline-offset: 2px; }
    .tomar:disabled { cursor: not-allowed; opacity: 0.55; }
    .en-carrito {
      position: absolute; top: -8px; right: 8px; background: var(--tinta); color: #fff;
      font-size: var(--t-xs); font-weight: 700; padding: 0.05rem 0.5rem; border-radius: 999px;
      animation: pop 260ms cubic-bezier(0.3, 1.6, 0.5, 1);
    }
    @keyframes pop { from { transform: scale(0.4); opacity: 0; } }
    @keyframes entra { from { opacity: 0; transform: translateX(10px); } }
    .lineas li { animation: entra 200ms ease-out; }

    .cuenta { position: sticky; top: 1rem; }
    .ticket {
      display: grid; gap: 1rem; background: var(--superficie); border: 1px solid var(--linea);
      border-radius: var(--r-panel); padding: 1.1rem 1.1rem 1.25rem;
      border-top: 6px solid var(--primario); box-shadow: 0 1px 2px rgba(15,50,44,0.06);
    }
    .vacia { padding: 1rem 0; }
    .lineas { list-style: none; margin: 0; padding: 0; display: grid; }
    .lineas li {
      display: grid; grid-template-columns: 1fr auto; grid-template-areas: 'txt txt' 'cant imp';
      gap: 0.4rem 0.75rem; padding: 0.65rem 0; border-bottom: 1px dashed var(--linea);
    }
    .linea-txt { grid-area: txt; display: grid; }
    .linea-txt span { font-size: var(--t-xs); }
    .cantidad { grid-area: cant; display: flex; gap: 0.3rem; align-items: center; }
    .cantidad input { width: 4rem; min-height: 2rem; text-align: center; padding: 0.2rem; }
    .cantidad .btn { width: 2rem; padding: 0; font-size: 1.1rem; }
    .importe { grid-area: imp; align-self: center; font-weight: 700; font-size: 1.05rem; }
    .total { display: flex; justify-content: space-between; align-items: baseline; border-top: 2px solid var(--tinta); padding-top: 0.6rem; }
    .total span:first-child { font-family: var(--f-titulo); font-weight: 700; font-size: var(--t-m); }
    .total .cifra { font-size: var(--t-xl); font-weight: 700; }
    .atiende { font-size: var(--t-xs); }
    .botones { display: grid; gap: 0.4rem; }
    .grande { min-height: 3rem; font-size: var(--t-m); }
    .cobrado { font-size: var(--t-xxl); font-weight: 700; color: var(--primario); }

    @media (max-width: 980px) {
      .pos { grid-template-columns: 1fr; }
      .cuenta { position: static; order: -1; }
    }
  `,
})
export class PuntoVenta {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly dinero = dinero;
  private readonly dlgListo = viewChild.required<ElementRef<HTMLDialogElement>>('dlgListo');
  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

  /** ?buscar= que manda el buscador de la barra superior. */
  readonly buscar = input<string>();

  protected readonly cargando = signal(true);
  protected readonly cobrando = signal(false);
  protected readonly enviando = signal(false);
  protected readonly busqueda = signal('');
  private readonly lotes = signal<Lote[]>([]);
  private readonly precios = signal(new Map<number, number>());
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly empleados = signal<Empleado[]>([]);
  protected readonly partidas = signal<Partida[]>([]);
  protected readonly idCliente = signal<number | null>(null);
  protected readonly idEmpleado = signal<number | null>(this.auth.usuario()?.idEmpleado ?? null);
  protected readonly venta = signal<Venta | null>(null);
  protected readonly correoVenta = signal<string | null>(null);

  protected readonly necesitaEmpleado = computed(() => !this.auth.usuario()?.idEmpleado);
  protected readonly cliente = computed(() => this.clientes().find(c => c.idCliente === this.idCliente()) ?? null);
  protected readonly total = computed(() => this.partidas().reduce((s, p) => s + p.precio * p.cantidad, 0));
  protected readonly puedeCobrar = computed(() => this.partidas().length > 0 && this.idEmpleado() != null);

  /** Lotes vendibles: con piezas y sin vencer, primero los que caducan antes (FEFO). */
  protected readonly disponibles = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    return this.lotes()
      .filter(l => l.stockActual > 0 && l.estado !== 'VENCIDO')
      .filter(l => !q || `${l.nombreProducto} ${l.codigoLote}`.toLowerCase().includes(q))
      .sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad) || a.nombreProducto.localeCompare(b.nombreProducto));
  });

  constructor() {
    this.cargar();
    effect(() => {
      const q = this.buscar();
      if (q) untracked(() => this.busqueda.set(q));
    });
  }

  private cargar(): void {
    forkJoin({
      lotes: this.api.get<Lote[]>('/api/lotes'),
      meds: this.api.get<Medicamento[]>('/api/medicamentos'),
      clientes: this.api.get<Cliente[]>('/api/clientes'),
      empleados: this.api.get<Empleado[]>('/api/empleados', { soloActivos: true }),
    }).subscribe({
      next: r => {
        this.lotes.set(r.lotes);
        this.precios.set(new Map(r.meds.map(m => [m.idMedicamento, m.precio])));
        this.clientes.set([...r.clientes].sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto)));
        this.empleados.set(r.empleados);
        this.cargando.set(false);
      },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  protected precioDe(l: Lote): number { return this.precios().get(l.idMedicamento) ?? 0; }
  protected enCarrito(l: Lote): number { return this.partidas().find(p => p.lote.idLote === l.idLote)?.cantidad ?? 0; }
  protected restante(l: Lote): number { return l.stockActual - this.enCarrito(l); }

  agregar(l: Lote): void {
    const p = this.partidas().find(x => x.lote.idLote === l.idLote);
    if (p) { this.cambiar(p, 1); return; }
    this.partidas.update(ps => [...ps, { lote: l, precio: this.precioDe(l), cantidad: 1 }]);
  }

  cambiar(p: Partida, delta: number): void {
    this.fijar(p, p.cantidad + delta);
  }

  fijar(p: Partida, valor: number): void {
    const n = Math.floor(Number(valor));
    if (!Number.isFinite(n)) return;
    if (n <= 0) {
      this.partidas.update(ps => ps.filter(x => x !== p));
      return;
    }
    const cantidad = Math.min(n, p.lote.stockActual);
    if (n > p.lote.stockActual) this.avisos.error(`El lote ${p.lote.codigoLote} sólo tiene ${p.lote.stockActual} piezas.`);
    this.partidas.update(ps => ps.map(x => (x === p ? { ...x, cantidad } : x)));
  }

  vaciar(): void {
    this.partidas.set([]);
  }

  cobrar(): void {
    if (!this.puedeCobrar()) return;
    this.cobrando.set(true);
    const cuerpo = {
      idCliente: this.idCliente(),
      idEmpleado: this.idEmpleado(),
      partidas: this.partidas().map(p => ({ idLote: p.lote.idLote, cantidad: p.cantidad })),
    };
    this.api.post<Venta>('/api/ventas', cuerpo).subscribe({
      next: v => {
        this.cobrando.set(false);
        this.correoVenta.set(this.cliente()?.correo ?? null);
        this.venta.set(v);
        this.partidas.set([]);
        this.idCliente.set(null);
        this.dlgListo().nativeElement.showModal();
        this.cargar();
      },
      error: e => { this.cobrando.set(false); this.avisos.error(e); },
    });
  }

  verTicket(v: Venta): void {
    this.api.verPdf(`/api/ventas/${v.idVenta}/pdf`).catch(e => this.avisos.error(e));
  }

  reenviar(v: Venta): void {
    this.enviando.set(true);
    this.api.post<Mensaje>(`/api/ventas/${v.idVenta}/ticket`, {}).subscribe({
      next: m => { this.enviando.set(false); this.avisos.ok(m.mensaje); },
      error: e => { this.enviando.set(false); this.avisos.error(e); },
    });
  }
}
