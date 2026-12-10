import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Cliente, Mensaje, Venta } from '../../core/models';
import { dinero, formatoFechaHora, hoyIso } from '../../core/formato';
import { Dialogo } from '../../shared/componentes/dialogo';
import { SiRol } from '../../core/si-rol';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

@Component({
  selector: 'app-ventas',
  imports: [FormsModule, RouterLink, Esqueleto, Vacio, Dialogo, SiRol],
  template: `
    <header class="cabecera">
      <div>
        <h1>{{ auth.esAdmin() ? 'Ventas y cancelaciones' : 'Tickets del día' }}</h1>
        <p>{{ auth.esAdmin()
          ? 'Historial completo de tickets. Abre una venta para ver sus partidas, reenviar el ticket o cancelarla.'
          : 'Los tickets de hoy. Abre uno para imprimirlo o volver a enviarlo por correo al cliente.' }}</p>
      </div>
      <div class="acciones">
        <a class="btn sec" routerLink="/reportes" *siRol="'ADMIN'">Reporte de ventas en PDF</a>
        <a class="btn" routerLink="/venta">Registrar venta</a>
      </div>
    </header>

    <div class="filtros">
      <label class="campo"><span>Desde</span><input type="date" [ngModel]="desde()" (ngModelChange)="desde.set($event)" /></label>
      <label class="campo"><span>Hasta</span><input type="date" [ngModel]="hasta()" (ngModelChange)="hasta.set($event)" /></label>
      <label class="campo"><span>Buscar</span><input type="search" [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)" placeholder="Folio, cliente o empleado" /></label>
    </div>

    @if (!cargando()) {
      <p class="suma">{{ visibles().length }} {{ visibles().length === 1 ? 'venta' : 'ventas' }} por <strong class="cifra">{{ dinero(sumaVisible()) }}</strong></p>
    }

    @if (cargando()) {
      <app-esqueleto [columnas]="6" etiqueta="ventas" />
    } @else {
      <div class="tabla-marco">
        <table>
          <thead><tr><th>Folio</th><th>Fecha y hora</th><th>Cliente</th><th>Atendió</th><th class="num">Productos</th><th class="num">Total</th><th><span class="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            @for (v of visibles(); track v.idVenta) {
              <tr>
                <td class="cifra fuerte">{{ v.idVenta }}</td>
                <td class="sin-corte">{{ fechaHora(v.fechaHora) }}</td>
                <td>{{ v.nombreCliente || 'Público general' }}</td>
                <td>{{ v.nombreEmpleado }}</td>
                <td class="num cifra">{{ piezas(v) }}</td>
                <td class="num cifra fuerte">{{ dinero(v.totalVenta) }}</td>
                <td class="acciones"><button type="button" class="btn liso chico" (click)="abrir(v)">Ver detalle</button></td>
              </tr>
            } @empty {
              <tr><td colspan="7"><app-vacio ilustracion="ticket" titulo="No hay ventas en este periodo" texto="Cambia las fechas o la búsqueda, o registra una venta nueva."><a class="btn sec" routerLink="/venta">Registrar venta</a></app-vacio></td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    <app-dialogo #dlg ancho="ancho" [titulo]="seleccion() ? 'Venta ' + seleccion()!.idVenta : ''" textoCancelar="Regresar"
                 [subtitulo]="seleccion() ? fechaHora(seleccion()!.fechaHora) + ', atendió ' + seleccion()!.nombreEmpleado + ', cliente ' + (seleccion()!.nombreCliente || 'público general') : null"
                 [ocupado]="enviando() || cancelando()" (cerrado)="seleccion.set(null)">
      @if (seleccion(); as v) {
        <div class="tabla-dlg">
          <table>
            <thead><tr><th>Producto</th><th>Lote</th><th class="num">Piezas</th><th class="num">Precio</th><th class="num">Importe</th></tr></thead>
            <tbody>
              @for (p of v.partidas; track p.idDetalle) {
                <tr><td>{{ p.nombreProducto }}</td><td class="cifra">{{ p.codigoLote }}</td><td class="num cifra">{{ p.cantidad }}</td>
                  <td class="num cifra">{{ dinero(p.precioUnitario) }}</td><td class="num cifra">{{ dinero(p.subtotal) }}</td></tr>
              }
            </tbody>
            <tfoot><tr><td colspan="4" class="num fuerte">Total</td><td class="num cifra fuerte">{{ dinero(v.totalVenta) }}</td></tr></tfoot>
          </table>
        </div>
        @if (confirmarCancelacion()) {
          <div class="confirmar" role="alert">
            <p><strong>¿Cancelar la venta {{ v.idVenta }}?</strong> Las piezas regresan a sus lotes y el ticket deja de existir.</p>
            <div class="fila">
              <button class="btn sec chico" type="button" (click)="confirmarCancelacion.set(false)" [disabled]="cancelando()">Conservar venta</button>
              <button class="btn peligro lleno chico" type="button" (click)="cancelar(v)" [disabled]="cancelando()" [attr.aria-busy]="cancelando()">Sí, cancelar venta</button>
            </div>
          </div>
        }
      }
      <div pie>
        @if (seleccion(); as v) {
          @if (auth.esAdmin() && !confirmarCancelacion()) {
            <button class="btn peligro" type="button" (click)="confirmarCancelacion.set(true)">Cancelar venta</button>
          }
          @if (correoDe(v); as correo) {
            <button class="btn sec" type="button" (click)="reenviar(v)" [disabled]="enviando()" [attr.aria-busy]="enviando()" [title]="'Enviar a ' + correo">Enviar ticket por correo</button>
          }
          <button class="btn" type="button" (click)="ticket(v)">Ver ticket PDF</button>
        }
      </div>
    </app-dialogo>
  `,
  styles: `
    .suma { margin: -0.25rem 0 0.75rem; color: var(--tinta-2); }
    .suma strong { color: var(--tinta); font-size: var(--t-m); }
    .fuerte { font-weight: 700; }
    .tabla-dlg { overflow-x: auto; border: 1px solid var(--linea); border-radius: var(--r-control); }
    tfoot td { border-top: 2px solid var(--tinta); border-bottom: 0; }
    .confirmar { background: var(--peligro-claro); border-radius: var(--r-control); padding: 0.8rem 0.9rem; display: grid; gap: 0.6rem; }
    .fila { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    @media (max-width: 600px) { .dlg-pie { flex-wrap: wrap; } }
  `,
})
export class Ventas {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly dinero = dinero;
  protected readonly fechaHora = formatoFechaHora;
  private readonly dlg = viewChild.required<Dialogo>('dlg');

  protected readonly cargando = signal(true);
  protected readonly enviando = signal(false);
  protected readonly cancelando = signal(false);
  protected readonly ventas = signal<Venta[]>([]);
  private readonly correos = signal(new Map<number, string>());
  // El empleado ve por defecto sólo lo de hoy; el administrador, todo el historial.
  protected readonly desde = signal(this.auth.esAdmin() ? '' : hoyIso());
  protected readonly hasta = signal(this.auth.esAdmin() ? '' : hoyIso());
  protected readonly busqueda = signal('');
  protected readonly seleccion = signal<Venta | null>(null);
  protected readonly confirmarCancelacion = signal(false);

  protected readonly visibles = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    const d = this.desde(), h = this.hasta();
    return this.ventas()
      .filter(v => (!d || v.fechaHora.slice(0, 10) >= d) && (!h || v.fechaHora.slice(0, 10) <= h))
      .filter(v => !q || `${v.idVenta} ${v.nombreCliente ?? 'público general'} ${v.nombreEmpleado}`.toLowerCase().includes(q))
      .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora));
  });
  protected readonly sumaVisible = computed(() => this.visibles().reduce((s, v) => s + v.totalVenta, 0));

  constructor() {
    this.cargar();
  }

  cargar(): void {
    forkJoin({ ventas: this.api.get<Venta[]>('/api/ventas'), clientes: this.api.get<Cliente[]>('/api/clientes') }).subscribe({
      next: r => {
        this.ventas.set(r.ventas);
        this.correos.set(new Map(r.clientes.filter(c => c.correo).map(c => [c.idCliente, c.correo!])));
        this.cargando.set(false);
      },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  protected piezas(v: Venta): number { return v.partidas.reduce((s, p) => s + p.cantidad, 0); }
  protected correoDe(v: Venta): string | null { return v.idCliente ? this.correos().get(v.idCliente) ?? null : null; }

  abrir(v: Venta): void {
    this.confirmarCancelacion.set(false);
    this.seleccion.set(v);
    this.dlg().abrir();
  }

  ticket(v: Venta): void {
    this.api.verPdf(`/api/ventas/${v.idVenta}/pdf`).catch(e => this.avisos.error(e));
  }

  reenviar(v: Venta): void {
    this.enviando.set(true);
    this.api.post<Mensaje>(`/api/ventas/${v.idVenta}/ticket`, {}).subscribe({
      next: m => { this.enviando.set(false); this.avisos.ok(m.mensaje); },
      error: e => { this.enviando.set(false); this.avisos.error(e); },
    });
  }

  cancelar(v: Venta): void {
    this.cancelando.set(true);
    this.api.delete(`/api/ventas/${v.idVenta}`).subscribe({
      next: () => { this.cancelando.set(false); this.dlg().cerrar(); this.avisos.ok(`Venta ${v.idVenta} cancelada. Las piezas regresaron a sus lotes.`); this.cargar(); },
      error: e => { this.cancelando.set(false); this.avisos.error(e); },
    });
  }
}
