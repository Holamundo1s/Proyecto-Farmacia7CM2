import { Component, ElementRef, computed, inject, input, signal, viewChild, effect, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Lote, Medicamento, Proveedor } from '../../core/models';
import { diasHasta, formatoFecha, hoyIso, nombreEstado } from '../../core/formato';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

type Vista = 'todos' | 'por-caducar' | 'vencidos' | 'agotados';

@Component({
  selector: 'app-lotes',
  imports: [ReactiveFormsModule, Esqueleto, Vacio],
  template: `
    <header class="cabecera">
      <div>
        <h1>Lotes y caducidades</h1>
        <p>Cada entrada de mercancía es un lote con su propia fecha de caducidad. Las ventas descuentan piezas del lote elegido.</p>
      </div>
      @if (auth.esAdmin()) {
        <div class="acciones"><button class="btn" type="button" (click)="abrir()">Registrar lote</button></div>
      }
    </header>

    <div class="filtros">
      <div class="pestanas" role="group" aria-label="Mostrar lotes">
        @for (p of pestanas; track p.vista) {
          <button type="button" [attr.aria-pressed]="vista() === p.vista" (click)="cambiar(p.vista)">{{ p.texto }}</button>
        }
      </div>
      @if (vista() === 'por-caducar') {
        <label class="campo dias">
          <span>Caducan en los próximos</span>
          <select [value]="dias()" (change)="dias.set(+$any($event.target).value)">
            @for (d of [15, 30, 60, 90, 180]; track d) { <option [value]="d">{{ d }} días</option> }
          </select>
        </label>
      }
      <label class="campo">
        <span>Buscar</span>
        <input type="search" [value]="busqueda()" (input)="busqueda.set($any($event.target).value)" placeholder="Producto, lote o proveedor" />
      </label>
    </div>

    @if (cargando()) {
      <app-esqueleto [columnas]="7" etiqueta="lotes" />
    } @else {
      <div class="tabla-marco">
        <table>
          <thead>
            <tr>
              <th>Lote</th><th>Producto</th><th>Proveedor</th><th class="num">Piezas</th>
              <th>Ingreso</th><th>Caducidad</th><th>Estado</th>
              @if (auth.esAdmin()) { <th><span class="sr-only">Acciones</span></th> }
            </tr>
          </thead>
          <tbody>
            @for (l of visibles(); track l.idLote) {
              <tr [class]="l.estado">
                <td class="cifra fuerte">{{ l.codigoLote }}</td>
                <td>{{ l.nombreProducto }}</td>
                <td>{{ l.nombreEmpresa }}</td>
                <td class="num cifra">{{ l.stockActual }}</td>
                <td class="sin-corte">{{ fecha(l.fechaIngreso) }}</td>
                <td class="sin-corte">
                  {{ fecha(l.fechaCaducidad) }}
                  <small class="tenue bloque">{{ faltan(l) }}</small>
                </td>
                <td><span class="sello {{ l.estado }}">{{ estado[l.estado] }}</span></td>
                @if (auth.esAdmin()) {
                  <td class="acciones">
                    <button class="btn liso chico" type="button" (click)="abrir(l)">Editar</button>
                    <button class="btn liso chico rojo" type="button" (click)="pedirBorrado(l)">Eliminar</button>
                  </td>
                }
              </tr>
            } @empty {
              <tr><td colspan="8"><app-vacio [titulo]="mensajeVacio()" /></td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    <dialog #dlg (close)="editando.set(null)" aria-labelledby="lote-titulo">
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="dlg-cab"><h2 id="lote-titulo">{{ editando() ? 'Editar lote ' + editando()!.codigoLote : 'Registrar lote' }}</h2></div>
        <div class="dlg-cuerpo">
          <label class="campo">
            <span>Código de lote</span>
            <input formControlName="codigoLote" maxlength="50" class="mayus" />
            <small>El que viene impreso en la caja, por ejemplo LOTE-NAP-001.</small>
          </label>
          <label class="campo">
            <span>Medicamento</span>
            <select formControlName="idMedicamento">
              <option [ngValue]="null">Elige un medicamento</option>
              @for (m of medicamentos(); track m.idMedicamento) { <option [ngValue]="m.idMedicamento">{{ m.nombreProducto }} ({{ m.presentacion }})</option> }
            </select>
          </label>
          <label class="campo">
            <span>Proveedor</span>
            <select formControlName="idProveedor">
              <option [ngValue]="null">Elige un proveedor</option>
              @for (p of proveedores(); track p.idProveedor) { <option [ngValue]="p.idProveedor">{{ p.nombreEmpresa }}</option> }
            </select>
          </label>
          <div class="dos">
            <label class="campo">
              <span>Piezas en existencia</span>
              <input formControlName="stockActual" type="number" min="0" step="1" />
            </label>
            <label class="campo">
              <span>Fecha de ingreso (opcional)</span>
              <input formControlName="fechaIngreso" type="date" />
            </label>
          </div>
          <label class="campo">
            <span>Fecha de caducidad</span>
            <input formControlName="fechaCaducidad" type="date" />
          </label>
          @if (form.touched && form.invalid) {
            <p class="falla">Completa código, medicamento, proveedor, piezas (0 o más) y fecha de caducidad.</p>
          }
        </div>
        <div class="dlg-pie">
          <button class="btn sec" type="button" (click)="dlg.close()">Cancelar</button>
          <button class="btn" type="submit" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar lote' }}</button>
        </div>
      </form>
    </dialog>

    <dialog #dlgBorrar aria-labelledby="borrar-lote">
      <div class="dlg-cab"><h2 id="borrar-lote">¿Eliminar el lote {{ porBorrar()?.codigoLote }}?</h2></div>
      <div class="dlg-cuerpo"><p>Sólo se pueden eliminar lotes que no aparecen en ninguna venta. Esta acción no se puede deshacer.</p></div>
      <div class="dlg-pie">
        <button class="btn sec" type="button" (click)="dlgBorrar.close()">Conservar</button>
        <button class="btn peligro lleno" type="button" (click)="borrar()">Eliminar lote</button>
      </div>
    </dialog>
  `,
  styles: `
    .dias { min-width: 180px !important; }
    .fuerte { font-weight: 700; }
    .bloque { display: block; font-size: var(--t-xs); }
    tr.VENCIDO td:first-child { box-shadow: inset 4px 0 0 var(--peligro); }
    tr.POR_CADUCAR td:first-child { box-shadow: inset 4px 0 0 var(--alerta); }
    tr.AGOTADO { color: var(--tinta-2); }
    .rojo { color: var(--peligro); }
    .rojo:hover { background: var(--peligro-claro); }
    .mayus { text-transform: uppercase; }
    .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
    .falla { color: var(--peligro); font-weight: 700; font-size: var(--t-xs); }
    @media (max-width: 520px) { .dos { grid-template-columns: 1fr; } }
  `,
})
export class Lotes {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly estado = nombreEstado;
  protected readonly fecha = formatoFecha;

  /** ?ver=por-caducar | vencidos | agotados, para llegar filtrado desde el panel. */
  readonly ver = input<string>();

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly dlgBorrar = viewChild.required<ElementRef<HTMLDialogElement>>('dlgBorrar');

  protected readonly pestanas: { vista: Vista; texto: string }[] = [
    { vista: 'todos', texto: 'Todos' },
    { vista: 'por-caducar', texto: 'Por caducar' },
    { vista: 'vencidos', texto: 'Vencidos' },
    { vista: 'agotados', texto: 'Agotados' },
  ];
  protected readonly vista = signal<Vista>('todos');
  protected readonly dias = signal(30);
  protected readonly busqueda = signal('');
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly lotes = signal<Lote[]>([]);
  protected readonly medicamentos = signal<Medicamento[]>([]);
  protected readonly proveedores = signal<Proveedor[]>([]);
  protected readonly editando = signal<Lote | null>(null);
  protected readonly porBorrar = signal<Lote | null>(null);

  protected readonly visibles = computed(() => {
    const q = this.busqueda().toLowerCase().trim();
    let l = this.lotes();
    if (this.vista() === 'agotados') l = l.filter(x => x.stockActual === 0);
    if (q) l = l.filter(x => `${x.codigoLote} ${x.nombreProducto} ${x.nombreEmpresa}`.toLowerCase().includes(q));
    return [...l].sort((a, b) => a.fechaCaducidad.localeCompare(b.fechaCaducidad));
  });

  protected readonly mensajeVacio = computed(() => ({
    'todos': 'No hay lotes registrados.',
    'por-caducar': `Ningún lote caduca en los próximos ${this.dias()} días.`,
    'vencidos': 'No hay lotes vencidos con piezas. El anaquel está en orden.',
    'agotados': 'No hay lotes agotados.',
  }[this.vista()]));

  protected readonly form = inject(FormBuilder).group({
    codigoLote: ['', [Validators.required, Validators.maxLength(50)]],
    idMedicamento: [null as number | null, Validators.required],
    idProveedor: [null as number | null, Validators.required],
    stockActual: [0 as number | null, [Validators.required, Validators.min(0)]],
    fechaIngreso: [''],
    fechaCaducidad: ['', Validators.required],
  });

  constructor() {
    effect(() => {
      const v = this.ver();
      untracked(() => this.vista.set(this.pestanas.some(p => p.vista === v) ? (v as Vista) : 'todos'));
    });
    effect(() => {
      this.vista(); this.dias();
      untracked(() => this.cargar());
    });
    forkJoin({ m: this.api.get<Medicamento[]>('/api/medicamentos'), p: this.api.get<Proveedor[]>('/api/proveedores') })
      .subscribe({ next: r => { this.medicamentos.set(r.m); this.proveedores.set(r.p); }, error: e => this.avisos.error(e) });
  }

  cambiar(v: Vista): void {
    this.router.navigate([], { queryParams: { ver: v === 'todos' ? null : v }, replaceUrl: true });
  }

  cargar(): void {
    const ruta = this.vista() === 'por-caducar' ? `/api/lotes/por-caducar?dias=${this.dias()}`
      : this.vista() === 'vencidos' ? '/api/lotes/vencidos' : '/api/lotes';
    this.cargando.set(true);
    this.api.get<Lote[]>(ruta).subscribe({
      next: l => { this.lotes.set(l); this.cargando.set(false); },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  protected faltan(l: Lote): string {
    const d = diasHasta(l.fechaCaducidad);
    if (d < 0) return `venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`;
    if (d === 0) return 'caduca hoy';
    return `en ${d} ${d === 1 ? 'día' : 'días'}`;
  }

  abrir(l?: Lote): void {
    this.editando.set(l ?? null);
    this.form.reset(l ? {
      codigoLote: l.codigoLote, idMedicamento: l.idMedicamento, idProveedor: l.idProveedor,
      stockActual: l.stockActual, fechaIngreso: l.fechaIngreso, fechaCaducidad: l.fechaCaducidad,
    } : { codigoLote: '', idMedicamento: null, idProveedor: null, stockActual: 0, fechaIngreso: hoyIso(), fechaCaducidad: '' });
    this.dlg().nativeElement.showModal();
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const cuerpo = { ...v, codigoLote: v.codigoLote!.trim().toUpperCase(), fechaIngreso: v.fechaIngreso || null };
    const l = this.editando();
    this.guardando.set(true);
    (l ? this.api.put<Lote>(`/api/lotes/${l.idLote}`, cuerpo) : this.api.post<Lote>('/api/lotes', cuerpo)).subscribe({
      next: r => {
        this.guardando.set(false);
        this.dlg().nativeElement.close();
        this.avisos.ok(`Lote ${r.codigoLote} ${l ? 'actualizado' : 'registrado'}.`);
        this.cargar();
      },
      error: e => { this.guardando.set(false); this.avisos.error(e); },
    });
  }

  pedirBorrado(l: Lote): void {
    this.porBorrar.set(l);
    this.dlgBorrar().nativeElement.showModal();
  }

  borrar(): void {
    const l = this.porBorrar();
    if (!l) return;
    this.api.delete(`/api/lotes/${l.idLote}`).subscribe({
      next: () => { this.dlgBorrar().nativeElement.close(); this.avisos.ok(`Se eliminó el lote ${l.codigoLote}.`); this.cargar(); },
      error: e => { this.dlgBorrar().nativeElement.close(); this.avisos.error(e); },
    });
  }
}
