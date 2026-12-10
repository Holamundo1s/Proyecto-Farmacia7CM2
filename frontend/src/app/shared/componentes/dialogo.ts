import { Component, ElementRef, booleanAttribute, input, output, signal, viewChild } from '@angular/core';

let siguienteId = 1;
let abiertos = 0;

/**
 * Ventana emergente estándar de la aplicación, sobre el <dialog> nativo.
 * - Siempre tiene tache (✕) arriba y "Cancelar" abajo.
 * - Se cierra con Escape o con clic fuera, salvo que `ocupado` esté activo (petición en curso).
 * - Si `sucio` está activo (formulario con cambios), pide confirmación antes de descartar.
 * - Bloquea el scroll de la página mientras está abierta y anima la entrada y la salida.
 *
 * Uso: el contenido va dentro; los botones de acción, en un elemento con el atributo `pie`.
 */
@Component({
  selector: 'app-dialogo',
  template: `
    <dialog #d class="dlg" [class.ancho]="ancho() === 'ancho'" [class.saliendo]="saliendo()"
            [attr.aria-labelledby]="id + '-t'" [attr.aria-describedby]="subtitulo() ? id + '-s' : null"
            [attr.aria-busy]="ocupado()"
            (keydown.escape)="$event.preventDefault(); intentarCerrar()" (cancel)="$event.preventDefault()"
            (mousedown)="inicioClic = $event.target" (click)="clicFondo($event)" (close)="alCerrar()">
      <div class="dlg-marco">
        <header class="dlg-cab">
          <div>
            <h2 [id]="id + '-t'">{{ titulo() }}</h2>
            @if (subtitulo()) { <p [id]="id + '-s'">{{ subtitulo() }}</p> }
          </div>
          <button type="button" class="dlg-x" (click)="intentarCerrar()" [disabled]="ocupado()" aria-label="Cerrar ventana">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        @if (confirmando()) {
          <div class="dlg-descartar" role="alert">
            <p><strong>Tienes cambios sin guardar.</strong> Si cierras ahora se pierden.</p>
            <div>
              <button #seguir type="button" class="btn sec chico" (click)="confirmando.set(false)">Seguir editando</button>
              <button type="button" class="btn peligro chico" (click)="cerrar()">Descartar cambios</button>
            </div>
          </div>
        }

        <div class="dlg-cuerpo"><ng-content /></div>

        <footer class="dlg-pie">
          <button type="button" class="btn sec dlg-cancelar" (click)="intentarCerrar()" [disabled]="ocupado()">{{ textoCancelar() }}</button>
          <ng-content select="[pie]" />
        </footer>
        @if (ocupado()) { <p class="sr-only" role="status">Procesando, espera un momento.</p> }
      </div>
    </dialog>
  `,
})
export class Dialogo {
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string | null>(null);
  readonly ancho = input<'normal' | 'ancho'>('normal');
  readonly textoCancelar = input('Cancelar');
  /** Hay una petición en curso: no se puede cerrar. */
  readonly ocupado = input(false, { transform: booleanAttribute });
  /** El formulario tiene cambios: confirmar antes de descartarlos. */
  readonly sucio = input(false, { transform: booleanAttribute });
  readonly cerrado = output<void>();

  protected readonly id = `dlg-${siguienteId++}`;
  protected readonly confirmando = signal(false);
  protected readonly saliendo = signal(false);
  protected inicioClic: EventTarget | null = null;
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  private readonly seguir = viewChild<ElementRef<HTMLButtonElement>>('seguir');

  get abierto(): boolean {
    return this.d().nativeElement.open;
  }

  abrir(): void {
    const d = this.d().nativeElement;
    if (d.open) return;
    this.confirmando.set(false);
    this.saliendo.set(false);
    d.showModal();
    if (abiertos++ === 0) document.documentElement.classList.add('sin-scroll');
  }

  /** Cierra sin preguntar (por ejemplo, después de guardar). */
  cerrar(): void {
    const d = this.d().nativeElement;
    if (!d.open || this.saliendo()) return;
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido) { d.close(); return; }
    this.saliendo.set(true);
    setTimeout(() => d.close(), 150);
  }

  /** Cierre pedido por la persona: respeta `ocupado` y `sucio`. */
  intentarCerrar(): void {
    if (this.ocupado()) return;
    if (this.sucio() && !this.confirmando()) {
      this.confirmando.set(true);
      setTimeout(() => this.seguir()?.nativeElement.focus());
      return;
    }
    this.cerrar();
  }

  protected clicFondo(e: MouseEvent): void {
    // Sólo cuenta si el clic empezó y terminó en el fondo (no al soltar un texto seleccionado).
    const d = this.d().nativeElement;
    if (e.target === d && this.inicioClic === d) this.intentarCerrar();
  }

  protected alCerrar(): void {
    this.saliendo.set(false);
    this.confirmando.set(false);
    if (--abiertos <= 0) { abiertos = 0; document.documentElement.classList.remove('sin-scroll'); }
    this.cerrado.emit();
  }
}
