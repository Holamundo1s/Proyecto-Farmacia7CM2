import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, forkJoin, map } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Lote, Medicamento } from '../../core/models';
import { dinero } from '../../core/formato';

interface Resultado { med: Medicamento; piezas: number; }

const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Buscador predictivo de medicamentos (combobox accesible) que lleva al punto de venta filtrado. */
@Component({
  selector: 'app-buscador',
  template: `
    <div class="caja" [class.abierto]="abierto()">
      <svg viewBox="0 0 24 24" aria-hidden="true" class="lupa"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
      <input #entrada type="search" role="combobox" aria-label="Buscar medicamento"
             aria-autocomplete="list" aria-controls="sugerencias" [attr.aria-expanded]="abierto()"
             [attr.aria-activedescendant]="activo() >= 0 ? 'sug-' + activo() : null"
             placeholder="Buscar medicamento por nombre o presentación" autocomplete="off"
             [value]="texto()" (input)="escribir($any($event.target).value)" (focus)="cargar(); enfocado.set(true)"
             (blur)="cerrarLuego()" (keydown)="tecla($event)" />
      <kbd class="atajo" aria-hidden="true">/</kbd>
    </div>
    @if (abierto()) {
      <ul id="sugerencias" role="listbox" class="lista" aria-label="Sugerencias">
        @if (cargando()) {
          <li class="nota">Cargando catálogo…</li>
        } @else {
          @for (r of resultados(); track r.med.idMedicamento; let i = $index) {
            <li [id]="'sug-' + i" role="option" [attr.aria-selected]="i === activo()" [class.activo]="i === activo()"
                (mousedown)="$event.preventDefault()" (click)="elegir(r)" (mouseenter)="activo.set(i)">
              <span class="nombre">{{ r.med.nombreProducto }}</span>
              <span class="det">{{ r.med.presentacion }}, {{ r.med.nombreCategoria }}</span>
              <span class="precio cifra">{{ dinero(r.med.precio) }}</span>
              <span class="disp" [class.sin]="r.piezas === 0">{{ r.piezas === 0 ? 'Sin existencias' : r.piezas + ' disponibles' }}</span>
            </li>
          } @empty {
            <li class="nota">Ningún medicamento coincide con “{{ texto() }}”.</li>
          }
        }
      </ul>
    }
    <span class="sr-only" aria-live="polite">{{ abierto() && !cargando() ? resultados().length + ' sugerencias' : '' }}</span>
  `,
  host: { '(document:keydown./)': 'atajo($event)' },
  styles: `
    :host { position: relative; display: block; width: 100%; max-width: 560px; }
    .caja { position: relative; display: flex; align-items: center; }
    .lupa { position: absolute; left: 0.85rem; width: 1.15rem; height: 1.15rem; fill: none; stroke: var(--tinta-2); stroke-width: 2.2; stroke-linecap: round; pointer-events: none; }
    input { padding-left: 2.6rem; padding-right: 2.5rem; background: var(--fondo); border-color: transparent; }
    input:hover { border-color: var(--linea); }
    input:focus { background: var(--superficie); }
    .atajo {
      position: absolute; right: 0.7rem; font: 600 0.75rem var(--f-texto); color: var(--tinta-2);
      border: 1px solid var(--linea); border-radius: 5px; padding: 0.05rem 0.4rem; background: var(--superficie);
    }
    .abierto .atajo { display: none; }
    .lista {
      position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 40; list-style: none; margin: 0; padding: 0.4rem;
      background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-control); box-shadow: var(--sombra-flotante);
      max-height: min(420px, 70vh); overflow-y: auto; animation: baja 140ms ease-out;
    }
    li[role='option'] {
      display: grid; grid-template-columns: 1fr auto; gap: 0 1rem; padding: 0.6rem 0.75rem; border-radius: 8px; cursor: pointer;
    }
    li.activo { background: var(--primario-claro); }
    .nombre { font-weight: 600; }
    .det { grid-column: 1; font-size: var(--t-xs); color: var(--tinta-2); }
    .precio { grid-column: 2; grid-row: 1; text-align: right; }
    .disp { grid-column: 2; grid-row: 2; font-size: var(--t-xs); color: var(--primario-hondo); text-align: right; }
    .disp.sin { color: var(--peligro); }
    .nota { padding: 0.75rem; color: var(--tinta-2); }
    @keyframes baja { from { opacity: 0; transform: translateY(-4px); } }
  `,
})
export class Buscador {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');
  protected readonly dinero = dinero;

  protected readonly texto = signal('');
  protected readonly enfocado = signal(false);
  protected readonly activo = signal(-1);
  protected readonly cargando = signal(false);
  private readonly catalogo = signal<Resultado[] | null>(null);

  /** El texto se filtra 250 ms después de que la persona deja de escribir. */
  private readonly consulta = toSignal(
    toObservable(this.texto).pipe(debounceTime(250), map(normalizar), distinctUntilChanged()),
    { initialValue: '' },
  );

  protected readonly resultados = computed(() => {
    const q = this.consulta();
    const todos = this.catalogo() ?? [];
    if (!q) return [];
    const palabras = q.split(/\s+/);
    return todos
      .filter(r => palabras.every(p => normalizar(`${r.med.nombreProducto} ${r.med.presentacion} ${r.med.nombreCategoria}`).includes(p)))
      .sort((a, b) => Number(!normalizar(a.med.nombreProducto).startsWith(q)) - Number(!normalizar(b.med.nombreProducto).startsWith(q)))
      .slice(0, 8);
  });

  protected readonly abierto = computed(() => this.enfocado() && this.consulta().length > 0);

  cargar(): void {
    if (this.catalogo() || this.cargando()) return;
    this.cargando.set(true);
    forkJoin({ meds: this.api.get<Medicamento[]>('/api/medicamentos'), lotes: this.api.get<Lote[]>('/api/lotes') }).subscribe({
      next: ({ meds, lotes }) => {
        const piezas = new Map<number, number>();
        for (const l of lotes) {
          if (l.estado !== 'VENCIDO') piezas.set(l.idMedicamento, (piezas.get(l.idMedicamento) ?? 0) + l.stockActual);
        }
        this.catalogo.set(meds.map(med => ({ med, piezas: piezas.get(med.idMedicamento) ?? 0 })));
        this.cargando.set(false);
      },
      error: () => { this.cargando.set(false); this.catalogo.set([]); },
    });
  }

  escribir(v: string): void {
    this.texto.set(v);
    this.activo.set(-1);
  }

  tecla(e: KeyboardEvent): void {
    const n = this.resultados().length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); this.activo.set((this.activo() + 1) % n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); this.activo.set((this.activo() - 1 + n) % n); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const r = this.resultados()[Math.max(this.activo(), 0)];
      if (r) this.elegir(r);
    } else if (e.key === 'Escape') { this.texto.set(''); }
  }

  elegir(r: Resultado): void {
    this.router.navigate(['/venta'], { queryParams: { buscar: r.med.nombreProducto } });
    this.texto.set('');
    this.entrada().nativeElement.blur();
  }

  cerrarLuego(): void {
    setTimeout(() => this.enfocado.set(false), 120);
  }

  /** La tecla "/" enfoca el buscador desde cualquier pantalla, salvo cuando se escribe en otro campo. */
  atajo(e: Event): void {
    const destino = e.target as HTMLElement;
    if (destino.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    this.entrada().nativeElement.focus();
  }
}
