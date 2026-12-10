import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { inicioDe } from '../../core/guards';
import { mensajeError } from '../../core/api.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <div class="pagina">
      <section class="caja" aria-hidden="true">
        <div class="etiqueta">
          <div class="franja"></div>
          <p class="nombre">Farmacia 7CM2</p>
          <p class="sub">Inventario por lote, ventas y caducidades</p>
          <dl>
            <div><dt>Lote</dt><dd>F7-2026</dd></div>
            <div><dt>Contenido</dt><dd>10 tablas, 1 API</dd></div>
            <div><dt>Cad.</dt><dd class="sello-cad">Sin caducidad</dd></div>
          </dl>
        </div>
      </section>

      <section class="acceso">
        <form [formGroup]="form" (ngSubmit)="entrar()" novalidate>
          <h1>Entrar al sistema</h1>
          <p class="tenue">Usa la cuenta que te dio el administrador de la farmacia.</p>

          @if (sesion() === 'expirada') {
            <p class="nota">Tu sesión terminó. Vuelve a entrar para continuar.</p>
          }

          <label class="campo">
            <span>Usuario</span>
            <input formControlName="username" autocomplete="username" autocapitalize="none" spellcheck="false" />
          </label>
          <label class="campo">
            <span>Contraseña</span>
            <input formControlName="password" type="password" autocomplete="current-password" />
          </label>

          @if (error()) {
            <p class="falla" role="alert">{{ error() }}</p>
          }

          <button class="btn" type="submit" [disabled]="cargando()">
            {{ cargando() ? 'Entrando…' : 'Entrar' }}
          </button>
          @if (cargando()) {
            <p class="tenue chico">Si la API estaba dormida, la primera entrada puede tardar hasta un minuto.</p>
          }
        </form>
      </section>
    </div>
  `,
  styles: `
    .pagina { min-height: 100vh; display: grid; grid-template-columns: 1.1fr 1fr; }
    .caja {
      background: var(--primario); display: grid; place-items: center; padding: 3rem 2rem;
      background-image: repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0 1px, transparent 1px 36px);
    }
    .etiqueta {
      width: min(380px, 100%); background: var(--superficie); border-radius: 4px; padding: 0 1.5rem 1.5rem;
      box-shadow: 0 30px 60px rgba(4, 30, 22, 0.35); transform: rotate(-2deg);
    }
    .franja { height: 14px; margin: 0 -1.5rem 1.25rem; background: var(--primario-hondo); border-radius: 4px 4px 0 0; }
    .nombre { font-family: var(--f-titulo); font-weight: 800; font-size: 2.3rem; line-height: 1; letter-spacing: -0.03em; color: var(--tinta); }
    .sub { margin-top: 0.4rem; color: var(--tinta-2); }
    dl { margin: 1.5rem 0 0; display: grid; border-top: 2px solid var(--tinta); }
    dl div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px solid var(--linea); }
    dt { font-weight: 700; }
    dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    .sello-cad { color: var(--primario); border: 2px solid var(--primario); padding: 0 0.4rem; border-radius: 3px; transform: rotate(-3deg); }
    .acceso { display: grid; place-items: center; padding: 2rem 1.25rem; }
    form { width: min(380px, 100%); display: grid; gap: 1rem; }
    h1 { font-size: var(--t-xxl); }
    .nota { background: var(--alerta-claro); color: #6b4000; padding: 0.6rem 0.8rem; border-radius: var(--r-control); }
    .falla { color: var(--peligro); font-weight: 700; }
    .chico { font-size: var(--t-xs); }
    @media (max-width: 860px) {
      .pagina { grid-template-columns: 1fr; }
      .caja { padding: 2rem 1rem 2.5rem; }
      .nombre { font-size: 2rem; }
    }
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  /** Parámetro ?sesion=expirada que pone el interceptor al cerrar la sesión. */
  readonly sesion = input<string>();

  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  entrar(): void {
    if (this.form.invalid) {
      this.error.set('Escribe tu usuario y tu contraseña.');
      return;
    }
    this.error.set('');
    this.cargando.set(true);
    const { username, password } = this.form.getRawValue();
    this.auth.login(username.trim(), password).subscribe({
      next: r => this.router.navigateByUrl(inicioDe(r.usuario.rol)),
      error: e => {
        this.cargando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }
}
