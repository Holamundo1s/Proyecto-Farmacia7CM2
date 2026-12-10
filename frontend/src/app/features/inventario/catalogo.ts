import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Campo, ConfigCatalogo, Fila, Opcion } from './catalogos';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

/** Página de alta, consulta, edición y baja para los catálogos sencillos. */
@Component({
  selector: 'app-catalogo',
  imports: [ReactiveFormsModule, Esqueleto, Vacio],
  template: `
    <header class="cabecera">
      <div>
        <h1>{{ c.titulo }}</h1>
        <p>{{ c.descripcion }}</p>
      </div>
      @if (puedeEscribir()) {
        <div class="acciones"><button class="btn" type="button" (click)="abrir()">Agregar {{ c.singular }}</button></div>
      }
    </header>

    <div class="filtros">
      <label class="campo">
        <span>Buscar</span>
        <input type="search" [value]="busqueda()" (input)="busqueda.set($any($event.target).value)" placeholder="Escribe para filtrar" />
      </label>
      <p class="tenue cuenta">{{ visibles().length }} de {{ filas().length }}</p>
    </div>

    @if (cargando()) {
      <app-esqueleto [columnas]="c.columnas.length" [etiqueta]="c.titulo.toLowerCase()" />
    } @else if (filas().length === 0) {
      <div class="tabla-marco">
        <app-vacio [titulo]="'Todavía no hay ' + c.titulo.toLowerCase()" [texto]="c.descripcion">
          @if (puedeEscribir()) { <button class="btn" type="button" (click)="abrir()">Agregar {{ c.singular }}</button> }
        </app-vacio>
      </div>
    } @else {
      <div class="tabla-marco">
        <table>
          <thead>
            <tr>
              @for (col of c.columnas; track col.titulo) { <th [class.num]="col.num">{{ col.titulo }}</th> }
              @if (puedeEscribir()) { <th><span class="sr-only">Acciones</span></th> }
            </tr>
          </thead>
          <tbody>
            @for (f of visibles(); track f[c.id]) {
              <tr>
                @for (col of c.columnas; track col.titulo) {
                  <td [class.num]="col.num" [class.cifra]="col.num">
                    @if (col.sello) {
                      @let s = col.sello(f);
                      <span class="sello {{ s.clase }}">{{ s.texto }}</span>
                    } @else {
                      {{ col.valor(f) }}
                    }
                  </td>
                }
                @if (puedeEscribir()) {
                  <td class="acciones">
                    <button class="btn liso chico" type="button" (click)="abrir(f)">Editar</button>
                    @if (auth.esAdmin()) {
                      <button class="btn liso chico rojo" type="button" (click)="pedirBorrado(f)">Eliminar</button>
                    }
                  </td>
                }
              </tr>
            } @empty {
              <tr><td [attr.colspan]="c.columnas.length + 1"><app-vacio ilustracion="busqueda" [titulo]="'Nada coincide con “' + busqueda() + '”'" texto="Revisa la ortografía o busca con menos palabras." /></td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    <dialog #dlg (close)="editando.set(null)" aria-labelledby="dlg-titulo">
      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="dlg-cab">
          <h2 id="dlg-titulo">{{ editando() ? 'Editar ' + c.singular : 'Agregar ' + c.singular }}</h2>
        </div>
        <div class="dlg-cuerpo">
          @for (campo of c.campos; track campo.clave) {
            @let ctrl = form.controls[campo.clave];
            @switch (campo.tipo) {
              @case ('check') {
                <label class="check"><input type="checkbox" [formControlName]="campo.clave" /> {{ campo.etiqueta }}</label>
              }
              @case ('select') {
                <label class="campo">
                  <span>{{ campo.etiqueta }}{{ esRequerido(campo) ? '' : ' (opcional)' }}</span>
                  <select [formControlName]="campo.clave">
                    <option [ngValue]="null">{{ esRequerido(campo) ? 'Elige una opción' : 'Ninguno' }}</option>
                    @for (o of opciones()[campo.clave] ?? []; track o.valor) { <option [ngValue]="o.valor">{{ o.texto }}</option> }
                  </select>
                  @if (campo.ayuda) { <small>{{ campo.ayuda }}</small> }
                </label>
              }
              @case ('area') {
                <label class="campo">
                  <span>{{ campo.etiqueta }}{{ esRequerido(campo) ? '' : ' (opcional)' }}</span>
                  <textarea [formControlName]="campo.clave" [attr.maxlength]="campo.max"></textarea>
                </label>
              }
              @default {
                <label class="campo">
                  <span>{{ campo.etiqueta }}{{ esRequerido(campo) ? '' : ' (opcional)' }}</span>
                  <input [formControlName]="campo.clave" [type]="tipoInput(campo)" [attr.maxlength]="campo.max"
                         [attr.step]="campo.tipo === 'dinero' ? '0.01' : null" [attr.min]="campo.tipo === 'dinero' ? '0.01' : null"
                         [attr.autocomplete]="campo.autocompletar ?? null" [class.mayus]="campo.mayusculas" />
                  @if (ctrl.invalid && ctrl.touched) {
                    <small class="falla">{{ mensajeCampo(campo) }}</small>
                  } @else if (campo.ayuda) {
                    <small>{{ campo.ayuda }}</small>
                  }
                </label>
              }
            }
          }
        </div>
        <div class="dlg-pie">
          <button class="btn sec" type="button" (click)="dlg.close()">Cancelar</button>
          <button class="btn" type="submit" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
        </div>
      </form>
    </dialog>

    <dialog #dlgBorrar aria-labelledby="borrar-titulo">
      <div class="dlg-cab"><h2 id="borrar-titulo">¿Eliminar {{ c.genero }} {{ c.singular }}?</h2></div>
      <div class="dlg-cuerpo">
        <p>Se eliminará <strong>{{ porBorrar() ? c.nombre(porBorrar()!) : '' }}</strong>. Esta acción no se puede deshacer.</p>
      </div>
      <div class="dlg-pie">
        <button class="btn sec" type="button" (click)="dlgBorrar.close()">Conservar</button>
        <button class="btn peligro lleno" type="button" (click)="borrar()">Eliminar</button>
      </div>
    </dialog>
  `,
  styles: `
    .cuenta { padding-bottom: 0.55rem; }
    .rojo { color: var(--peligro); }
    .rojo:hover { background: var(--peligro-claro); }
    .mayus { text-transform: uppercase; }
  `,
})
export class Catalogo {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly c: ConfigCatalogo = inject(ActivatedRoute).snapshot.data['catalogo'];

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly dlgBorrar = viewChild.required<ElementRef<HTMLDialogElement>>('dlgBorrar');

  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly filas = signal<Fila[]>([]);
  protected readonly busqueda = signal('');
  protected readonly editando = signal<Fila | null>(null);
  protected readonly porBorrar = signal<Fila | null>(null);
  protected readonly opciones = signal<Partial<Record<string, Opcion[]>>>({});

  protected readonly puedeEscribir = computed(() => this.c.escritura === 'todos' || this.auth.esAdmin());
  protected readonly visibles = computed(() => {
    const q = normalizar(this.busqueda());
    return q ? this.filas().filter(f => normalizar(this.c.textoBusqueda(f)).includes(q)) : this.filas();
  });

  protected readonly form = new FormGroup<Record<string, FormControl>>(
    Object.fromEntries(this.c.campos.map(campo => [campo.clave, new FormControl(campo.inicial ?? (campo.tipo === 'check' ? false : null), validadores(campo))])),
  );

  constructor() {
    this.cargar();
    const fuentes = this.c.campos.filter(campo => campo.origen || campo.opciones);
    forkJoin(Object.fromEntries(fuentes.map(campo => [campo.clave, campo.origen ? this.api.get<Fila[]>(campo.origen.ruta) : of(null)])))
      .subscribe({
        next: datos => this.opciones.set(Object.fromEntries(fuentes.map(campo => [campo.clave,
          campo.opciones ?? (datos[campo.clave] as Fila[]).map(x => ({ valor: x[campo.origen!.valor], texto: campo.origen!.texto(x) }))]))),
        error: e => this.avisos.error(e),
      });
  }

  cargar(): void {
    this.api.get<Fila[]>(this.c.ruta).subscribe({
      next: f => { this.filas.set(f); this.cargando.set(false); },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  abrir(fila?: Fila): void {
    this.editando.set(fila ?? null);
    this.form.reset();
    for (const campo of this.c.campos) {
      const ctrl = this.form.controls[campo.clave];
      ctrl.setValidators(validadores(campo, !fila));
      ctrl.setValue(fila ? (campo.tipo === 'clave' ? null : fila[campo.clave] ?? null) : campo.inicial ?? (campo.tipo === 'check' ? false : null));
      ctrl.updateValueAndValidity();
    }
    this.dlg().nativeElement.showModal();
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const cuerpo: Fila = {};
    for (const campo of this.c.campos) {
      let v = this.form.controls[campo.clave].value;
      if (typeof v === 'string') {
        v = v.trim();
        if (campo.mayusculas) v = v.toUpperCase();
        if (v === '') v = null;
      }
      if (campo.tipo === 'dinero' || campo.tipo === 'numero') v = v == null ? null : Number(v);
      cuerpo[campo.clave] = v;
    }
    const fila = this.editando();
    this.guardando.set(true);
    const peticion = fila ? this.api.put<Fila>(`${this.c.ruta}/${fila[this.c.id]}`, cuerpo) : this.api.post<Fila>(this.c.ruta, cuerpo);
    peticion.subscribe({
      next: r => {
        this.guardando.set(false);
        this.dlg().nativeElement.close();
        this.avisos.ok(`${capital(this.c.singular)} ${this.c.nombre(r)} ${fila ? 'actualizad' : 'agregad'}${this.c.genero === 'la' ? 'a' : 'o'}.`);
        this.cargar();
      },
      error: e => { this.guardando.set(false); this.avisos.error(e); },
    });
  }

  pedirBorrado(fila: Fila): void {
    this.porBorrar.set(fila);
    this.dlgBorrar().nativeElement.showModal();
  }

  borrar(): void {
    const fila = this.porBorrar();
    if (!fila) return;
    this.api.delete(`${this.c.ruta}/${fila[this.c.id]}`).subscribe({
      next: () => {
        this.dlgBorrar().nativeElement.close();
        this.avisos.ok(`Se eliminó ${this.c.nombre(fila)}.`);
        this.cargar();
      },
      error: e => { this.dlgBorrar().nativeElement.close(); this.avisos.error(e); },
    });
  }

  protected esRequerido(campo: Campo): boolean {
    return !!campo.requerido || (!!campo.requeridoAlCrear && !this.editando());
  }

  protected tipoInput(campo: Campo): string {
    return { correo: 'email', numero: 'number', dinero: 'number', clave: 'password' }[campo.tipo as string] ?? 'text';
  }

  protected mensajeCampo(campo: Campo): string {
    const e = this.form.controls[campo.clave].errors ?? {};
    if (e['required']) return 'Este dato es obligatorio.';
    if (e['email']) return 'Escribe un correo válido, por ejemplo nombre@dominio.com.';
    if (e['min']) return 'Debe ser mayor que cero.';
    if (e['minlength']) return 'Debe tener al menos 8 caracteres.';
    if (e['pattern']) return campo.ayuda ?? 'El formato no es válido.';
    return 'Revisa este dato.';
  }
}

function validadores(campo: Campo, creando = true): ValidatorFn[] {
  const v: ValidatorFn[] = [];
  if (campo.requerido || (campo.requeridoAlCrear && creando)) v.push(campo.tipo === 'check' ? Validators.requiredTrue : Validators.required);
  if (campo.tipo === 'correo') v.push(Validators.email);
  if (campo.tipo === 'dinero') v.push(Validators.min(0.01));
  if (campo.tipo === 'clave') v.push(Validators.minLength(8));
  if (campo.patron) v.push(campo.mayusculas ? mayusculasPatron(campo.patron) : Validators.pattern(campo.patron));
  return v;
}

/** Valida el patrón sobre el texto en mayúsculas (el RFC se puede escribir en minúsculas). */
function mayusculasPatron(patron: string): ValidatorFn {
  const re = new RegExp(patron);
  return c => (!c.value || re.test(String(c.value).trim().toUpperCase()) ? null : { pattern: true });
}

const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
