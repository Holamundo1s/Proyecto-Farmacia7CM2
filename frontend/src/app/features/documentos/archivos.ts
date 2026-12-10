import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, entregarArchivo } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { Archivo, Medicamento } from '../../core/models';
import { formatoFechaHora } from '../../core/formato';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';
import { Dialogo } from '../../shared/componentes/dialogo';

const PERMITIDOS = '.pdf,.png,.jpg,.jpeg,.webp,.txt';
const MAX_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-archivos',
  imports: [FormsModule, Esqueleto, Vacio, Dialogo],
  template: `
    <header class="cabecera">
      <div>
        <h1>Archivos</h1>
        <p>Fichas técnicas, facturas de proveedor o fotos de producto. Se guardan en la base de datos con su huella SHA-256.</p>
      </div>
    </header>

    @if (auth.esAdmin()) {
      <form class="subir" (submit)="$event.preventDefault(); subir()">
        <label class="zona" [class.lista]="elegido()" (dragover)="$event.preventDefault()" (drop)="soltar($event)">
          <input #entrada type="file" [accept]="permitidos" (change)="elegir($any($event.target).files)" class="sr-only" />
          @if (elegido(); as f) {
            <strong>{{ f.name }}</strong>
            <span class="tenue">{{ tamano(f.size) }}. Haz clic para cambiarlo.</span>
          } @else {
            <strong>Elige un archivo o suéltalo aquí</strong>
            <span class="tenue">PDF, PNG, JPG, WEBP o TXT de hasta 10 MB.</span>
          }
        </label>
        <label class="campo">
          <span>Medicamento relacionado (opcional)</span>
          <select [(ngModel)]="idMedicamento" name="med">
            <option [ngValue]="null">Ninguno</option>
            @for (m of medicamentos(); track m.idMedicamento) { <option [ngValue]="m.idMedicamento">{{ m.nombreProducto }}</option> }
          </select>
        </label>
        <button class="btn" type="submit" [disabled]="!elegido() || subiendo()">{{ subiendo() ? 'Subiendo…' : 'Subir archivo' }}</button>
      </form>
    }

    @if (cargando()) {
      <app-esqueleto [columnas]="6" etiqueta="archivos" />
    } @else {
      <div class="tabla-marco">
        <table>
          <thead><tr><th>Nombre</th><th>Tipo</th><th class="num">Tamaño</th><th>Medicamento</th><th>Subido</th><th>Huella</th><th><span class="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            @for (a of archivos(); track a.idArchivo) {
              <tr>
                <td class="fuerte">{{ a.nombreOriginal }}</td>
                <td>{{ tipo(a.tipoContenido) }}</td>
                <td class="num cifra">{{ tamano(a.tamanoBytes) }}</td>
                <td>{{ a.idMedicamento ? nombreMed(a.idMedicamento) : '' }}</td>
                <td>{{ fechaHora(a.fechaSubida) }}</td>
                <td><code [title]="a.sha256">{{ a.sha256.slice(0, 10) }}</code></td>
                <td class="acciones">
                  <button class="btn liso chico" type="button" (click)="descargar(a)">Descargar</button>
                  @if (auth.esAdmin()) {
                    <button class="btn liso chico rojo" type="button" (click)="pedirBorrado(a)">Eliminar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7"><app-vacio ilustracion="documento" titulo="Aún no hay archivos" [texto]="auth.esAdmin() ? 'Sube una ficha técnica, una factura o una foto de producto con el formulario de arriba.' : 'Cuando el administrador suba documentos aparecerán aquí.'" /></td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    <app-dialogo #dlgBorrar [titulo]="'¿Eliminar ' + (porBorrar()?.nombreOriginal ?? '') + '?'" textoCancelar="Conservar" [ocupado]="borrando()">
      <p>El archivo se borra de la base de datos y no se puede recuperar.</p>
      <div pie>
        <button class="btn peligro lleno" type="button" (click)="borrar()" [disabled]="borrando()" [attr.aria-busy]="borrando()">Eliminar archivo</button>
      </div>
    </app-dialogo>
  `,
  styles: `
    .subir {
      display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto; gap: 1rem; align-items: end;
      margin-bottom: 1.5rem; padding: 1rem; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel);
    }
    .zona {
      display: grid; gap: 0.15rem; padding: 0.9rem 1rem; border: 2px dashed var(--linea); border-radius: var(--r-control);
      cursor: pointer; background: var(--fondo);
    }
    .zona:hover, .zona:focus-within { border-color: var(--primario); }
    .zona.lista { border-style: solid; border-color: var(--primario); background: var(--primario-claro); }
    .zona span { font-size: var(--t-xs); }
    .fuerte { font-weight: 700; }
    code { font-size: var(--t-xs); color: var(--tinta-2); }
    .rojo { color: var(--peligro); } .rojo:hover { background: var(--peligro-claro); }
    @media (max-width: 760px) { .subir { grid-template-columns: 1fr; } }
  `,
})
export class Archivos {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly permitidos = PERMITIDOS;
  protected readonly fechaHora = formatoFechaHora;
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('entrada');
  private readonly dlgBorrar = viewChild.required<Dialogo>('dlgBorrar');
  protected readonly borrando = signal(false);

  protected readonly cargando = signal(true);
  protected readonly subiendo = signal(false);
  protected readonly archivos = signal<Archivo[]>([]);
  protected readonly medicamentos = signal<Medicamento[]>([]);
  private readonly nombres = computed(() => new Map(this.medicamentos().map(m => [m.idMedicamento, m.nombreProducto])));
  protected readonly elegido = signal<File | null>(null);
  protected readonly porBorrar = signal<Archivo | null>(null);
  protected idMedicamento: number | null = null;

  constructor() {
    this.cargar();
  }

  cargar(): void {
    forkJoin({ a: this.api.get<Archivo[]>('/api/archivos'), m: this.api.get<Medicamento[]>('/api/medicamentos') }).subscribe({
      next: r => {
        this.archivos.set([...r.a].sort((x, y) => y.fechaSubida.localeCompare(x.fechaSubida)));
        this.medicamentos.set(r.m);
        this.cargando.set(false);
      },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  protected nombreMed(id: number): string { return this.nombres().get(id) ?? `#${id}`; }
  protected tipo(t: string): string { return t.split('/')[1]?.toUpperCase().replace('PLAIN', 'TXT') ?? t; }
  protected tamano(b: number): string {
    return b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;
  }

  elegir(lista: FileList | null): void {
    const f = lista?.[0] ?? null;
    if (f && f.size > MAX_BYTES) {
      this.avisos.error(`${f.name} pesa ${this.tamano(f.size)}; el límite es 10 MB.`);
      return;
    }
    this.elegido.set(f);
  }

  soltar(e: DragEvent): void {
    e.preventDefault();
    this.elegir(e.dataTransfer?.files ?? null);
  }

  subir(): void {
    const f = this.elegido();
    if (!f) return;
    const datos = new FormData();
    datos.append('archivo', f);
    const ruta = this.idMedicamento ? `/api/archivos?idMedicamento=${this.idMedicamento}` : '/api/archivos';
    this.subiendo.set(true);
    this.api.post<Archivo>(ruta, datos).subscribe({
      next: a => {
        this.subiendo.set(false);
        this.elegido.set(null);
        this.idMedicamento = null;
        const input = this.entrada()?.nativeElement;
        if (input) input.value = '';
        this.avisos.ok(`${a.nombreOriginal} se subió.`);
        this.cargar();
      },
      error: e => { this.subiendo.set(false); this.avisos.error(e); },
    });
  }

  descargar(a: Archivo): void {
    this.api.archivo(`/api/archivos/${a.idArchivo}/descarga`).subscribe({
      next: r => entregarArchivo(r.blob, a.nombreOriginal),
      error: e => this.avisos.error(e),
    });
  }

  pedirBorrado(a: Archivo): void {
    this.porBorrar.set(a);
    this.dlgBorrar().abrir();
  }

  borrar(): void {
    const a = this.porBorrar();
    if (!a) return;
    this.borrando.set(true);
    this.api.delete(`/api/archivos/${a.idArchivo}`).subscribe({
      next: () => { this.borrando.set(false); this.dlgBorrar().cerrar(); this.avisos.ok(`Se eliminó ${a.nombreOriginal}.`); this.cargar(); },
      error: e => { this.borrando.set(false); this.dlgBorrar().cerrar(); this.avisos.error(e); },
    });
  }
}
