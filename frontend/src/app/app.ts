import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisoService } from './core/aviso.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="avisos" aria-live="polite">
      @for (a of avisos.avisos(); track a.id) {
        <div class="aviso" [class.error]="a.tipo === 'error'" [attr.role]="a.tipo === 'error' ? 'alert' : 'status'">
          <span class="icono" aria-hidden="true">
            @if (a.tipo === 'error') { <svg viewBox="0 0 24 24"><path d="M12 7v6M12 16.5v.5" /></svg> }
            @else { <svg viewBox="0 0 24 24"><path d="m6.5 12.5 3.5 3.5 7.5-8" /></svg> }
          </span>
          <span class="texto">{{ a.texto }}</span>
          <button type="button" class="btn liso chico" (click)="avisos.cerrar(a.id)" aria-label="Cerrar aviso">✕</button>
        </div>
      }
    </div>
  `,
  styles: `
    .avisos {
      position: fixed; left: 50%; bottom: 1.25rem; transform: translateX(-50%); z-index: 50;
      display: grid; gap: 0.5rem; width: min(400px, calc(100vw - 2rem)); pointer-events: none;
    }
    .aviso { pointer-events: auto; }
    @media (max-width: 860px) { .avisos { bottom: auto; top: 0.75rem; } }
    .aviso {
      display: flex; align-items: center; gap: 0.75rem;
      padding: 0.65rem 0.5rem 0.65rem 0.75rem; border-radius: 14px;
      background: var(--tinta); color: #fff; box-shadow: var(--sombra-flotante);
      animation: entra 220ms cubic-bezier(0.2, 0.8, 0.3, 1);
    }
    .texto { flex: 1; }
    .icono { flex: none; width: 1.75rem; height: 1.75rem; border-radius: 50%; display: grid; place-items: center; background: #5eead4; color: var(--tinta); }
    .icono svg { width: 1.1rem; height: 1.1rem; fill: none; stroke: currentColor; stroke-width: 2.8; stroke-linecap: round; stroke-linejoin: round; }
    .aviso.error .icono { background: #fca5a5; }
    .aviso .btn.liso { color: #fff; }
    .aviso .btn.liso:hover { background: rgba(255,255,255,0.12); }
    @keyframes entra { from { transform: translateY(10px) scale(0.97); opacity: 0; } }
  `,
})
export class App {
  protected readonly avisos = inject(AvisoService);
}
