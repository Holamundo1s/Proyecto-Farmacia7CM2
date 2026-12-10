import { Component, ElementRef, computed, inject, signal, viewChild, effect, untracked } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Empleado } from '../../core/models';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

@Component({
  selector: 'app-empleados',
  imports: [ReactiveFormsModule, Esqueleto, Vacio],
  template: `
    <header class="cabecera">
      <div>
        <h1>Empleados</h1>
        <p>Personal de la farmacia. Al dar de baja a alguien se conserva su historial de ventas y se puede reactivar después.</p>
      </div>
      @if (auth.esAdmin()) {
        <div class="acciones"><button class="btn" type="button" (click)="abrir()">Agregar empleado</button></div>
      }
    </header>

    <div class="filtros">
      <div class="pestanas" role="group" aria-label="Mostrar empleados">
        <button type="button" [attr.aria-pressed]="soloActivos()" (click)="soloActivos.set(true)">Activos</button>
        <button type="button" [attr.aria-pressed]="!soloActivos()" (click)="soloActivos.set(false)">Todos</button>
      </div>
    </div>

    @if (cargando()) {
      <app-esqueleto [columnas]="5" etiqueta="empleados" />
    } @else {
      <div class="tabla-marco">
        <table>
          <thead>
            <tr><th>Nombre</th><th>Puesto</th><th>RFC</th><th>Teléfono</th><th>Estado</th>
              @if (auth.esAdmin()) { <th><span class="sr-only">Acciones</span></th> }</tr>
          </thead>
          <tbody>
            @for (e of empleados(); track e.idEmpleado) {
              <tr [class.baja]="!e.activo">
                <td><strong>{{ e.nombre }} {{ e.apellidos }}</strong></td>
                <td>{{ e.puesto }}</td>
                <td class="cifra">{{ e.rfc }}</td>
                <td>{{ e.telefono || '' }}</td>
                <td><span class="sello" [class.ok]="e.activo" [class.no]="!e.activo">{{ e.activo ? 'Activo' : 'De baja' }}</span></td>
                @if (auth.esAdmin()) {
                  <td class="acciones">
                    <button class="btn liso chico" type="button" (click)="abrir(e)">Editar</button>
                    @if (e.activo) {
                      <button class="btn liso chico rojo" type="button" (click)="pedirBaja(e)">Dar de baja</button>
                    } @else {
                      <button class="btn liso chico" type="button" (click)="reactivar(e)">Reactivar</button>
                    }
                  </td>
                }
              </tr>
            } @empty {
              <tr><td colspan="6"><app-vacio [titulo]="soloActivos() ? 'No hay empleados activos' : 'No hay empleados registrados'" texto="Agrega al personal para poder registrar quién atiende cada venta.">@if (auth.esAdmin()) { <button class="btn sec" type="button" (click)="abrir()">Agregar empleado</button> }</app-vacio></td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    <dialog #dlg (close)="editando.set(null)" aria-labelledby="emp-titulo">
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="dlg-cab"><h2 id="emp-titulo">{{ editando() ? 'Editar empleado' : 'Agregar empleado' }}</h2></div>
        <div class="dlg-cuerpo">
          <div class="dos">
            <label class="campo"><span>Nombre</span><input formControlName="nombre" maxlength="80" autocomplete="off" /></label>
            <label class="campo"><span>Apellidos</span><input formControlName="apellidos" maxlength="80" autocomplete="off" /></label>
          </div>
          <label class="campo"><span>Puesto</span><input formControlName="puesto" maxlength="50" placeholder="Cajera, Farmacéutico, Gerente…" /></label>
          <label class="campo">
            <span>RFC</span>
            <input formControlName="rfc" maxlength="13" class="mayus" />
            <small [class.falla]="form.controls.rfc.invalid && form.controls.rfc.touched">13 caracteres, por ejemplo CAMA990101QR5.</small>
          </label>
          <label class="campo">
            <span>Teléfono (opcional)</span>
            <input formControlName="telefono" inputmode="numeric" maxlength="15" autocomplete="off" />
            <small [class.falla]="form.controls.telefono.invalid && form.controls.telefono.touched">Sólo números, de 10 a 15 dígitos.</small>
          </label>
        </div>
        <div class="dlg-pie">
          <button class="btn sec" type="button" (click)="dlg.close()">Cancelar</button>
          <button class="btn" type="submit" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
        </div>
      </form>
    </dialog>

    <dialog #dlgBaja aria-labelledby="baja-titulo">
      <div class="dlg-cab"><h2 id="baja-titulo">¿Dar de baja a {{ porBaja()?.nombre }}?</h2></div>
      <div class="dlg-cuerpo"><p>Ya no aparecerá para registrar ventas. Sus ventas anteriores se conservan y puedes reactivarlo cuando quieras.</p></div>
      <div class="dlg-pie">
        <button class="btn sec" type="button" (click)="dlgBaja.close()">Cancelar</button>
        <button class="btn peligro lleno" type="button" (click)="darBaja()">Dar de baja</button>
      </div>
    </dialog>
  `,
  styles: `
    tr.baja { color: var(--tinta-2); }
    .rojo { color: var(--peligro); } .rojo:hover { background: var(--peligro-claro); }
    .mayus { text-transform: uppercase; }
    .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
    small.falla { color: var(--peligro); }
    @media (max-width: 520px) { .dos { grid-template-columns: 1fr; } }
  `,
})
export class Empleados {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly dlgBaja = viewChild.required<ElementRef<HTMLDialogElement>>('dlgBaja');

  protected readonly soloActivos = signal(true);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  private readonly lista = signal<Empleado[]>([]);
  protected readonly empleados = computed(() => [...this.lista()].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre)));
  protected readonly editando = signal<Empleado | null>(null);
  protected readonly porBaja = signal<Empleado | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    apellidos: ['', [Validators.required, Validators.maxLength(80)]],
    puesto: ['', [Validators.required, Validators.maxLength(50)]],
    rfc: ['', [Validators.required, (c: AbstractControl) => (/^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/.test(String(c.value).trim().toUpperCase()) ? null : { pattern: true })]],
    telefono: ['', Validators.pattern(/^(\d{10,15})?$/)],
  });

  constructor() {
    effect(() => { this.soloActivos(); untracked(() => this.cargar()); });
  }

  cargar(): void {
    this.cargando.set(true);
    this.api.get<Empleado[]>('/api/empleados', { soloActivos: this.soloActivos() }).subscribe({
      next: e => { this.lista.set(e); this.cargando.set(false); },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  abrir(e?: Empleado): void {
    this.editando.set(e ?? null);
    this.form.reset(e ? { nombre: e.nombre, apellidos: e.apellidos, puesto: e.puesto, rfc: e.rfc, telefono: e.telefono ?? '' } : undefined);
    this.dlg().nativeElement.showModal();
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    const cuerpo = { nombre: v.nombre.trim(), apellidos: v.apellidos.trim(), puesto: v.puesto.trim(), rfc: v.rfc.trim().toUpperCase(), telefono: v.telefono.trim() || null };
    const e = this.editando();
    this.guardando.set(true);
    (e ? this.api.put<Empleado>(`/api/empleados/${e.idEmpleado}`, cuerpo) : this.api.post<Empleado>('/api/empleados', cuerpo)).subscribe({
      next: r => {
        this.guardando.set(false);
        this.dlg().nativeElement.close();
        this.avisos.ok(`${r.nombre} ${r.apellidos} ${e ? 'actualizado' : 'agregado'}.`);
        this.cargar();
      },
      error: err => { this.guardando.set(false); this.avisos.error(err); },
    });
  }

  pedirBaja(e: Empleado): void {
    this.porBaja.set(e);
    this.dlgBaja().nativeElement.showModal();
  }

  darBaja(): void {
    const e = this.porBaja();
    if (!e) return;
    this.api.delete(`/api/empleados/${e.idEmpleado}`).subscribe({
      next: () => { this.dlgBaja().nativeElement.close(); this.avisos.ok(`${e.nombre} quedó dado de baja.`); this.cargar(); },
      error: err => { this.dlgBaja().nativeElement.close(); this.avisos.error(err); },
    });
  }

  reactivar(e: Empleado): void {
    this.api.patch<Empleado>(`/api/empleados/${e.idEmpleado}/reactivar`).subscribe({
      next: () => { this.avisos.ok(`${e.nombre} está activo otra vez.`); this.cargar(); },
      error: err => this.avisos.error(err),
    });
  }
}
