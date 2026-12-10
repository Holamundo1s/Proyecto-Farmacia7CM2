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
        <div class="aviso" [class.error]="a.tipo === 'error'" role="status">
          <span>{{ a.texto }}</span>
          <button type="button" class="btn liso chico" (click)="avisos.cerrar(a.id)" aria-label="Cerrar aviso">✕</button>
        </div>
      }
    </div>
  `,
  styles: `
    .avisos { position: fixed; right: 1rem; bottom: 1rem; display: grid; gap: 0.5rem; z-index: 50; width: min(420px, calc(100vw - 2rem)); }
    .aviso {
      display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
      padding: 0.7rem 0.6rem 0.7rem 1rem; border-radius: var(--r-panel);
      background: var(--tinta); color: #fff; box-shadow: 0 10px 30px rgba(8, 40, 31, 0.3);
      border-left: 5px solid #5fc7a2; animation: entra 180ms ease-out;
    }
    .aviso.error { border-left-color: #ff8a80; }
    .aviso .btn.liso { color: #fff; }
    .aviso .btn.liso:hover { background: rgba(255,255,255,0.12); }
    @keyframes entra { from { transform: translateY(8px); opacity: 0; } }
  `,
})
export class App {
  protected readonly avisos = inject(AvisoService);
}
