import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AvisoService } from '../../core/aviso.service';
import { Mensaje } from '../../core/models';

@Component({
  selector: 'app-correo',
  imports: [ReactiveFormsModule],
  template: `
    <header class="cabecera">
      <div>
        <h1>Correo de prueba</h1>
        <p>Comprueba que el servidor de correo está bien configurado antes de depender de los tickets por correo.</p>
      </div>
    </header>

    <form class="sobre" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <label class="campo">
        <span>Para</span>
        <input formControlName="destinatario" type="email" autocomplete="email" placeholder="nombre@dominio.com" />
        @if (form.controls.destinatario.invalid && form.controls.destinatario.touched) {
          <small class="falla">Escribe un correo válido.</small>
        }
      </label>
      <label class="campo">
        <span>Asunto</span>
        <input formControlName="asunto" maxlength="150" />
      </label>
      <label class="campo">
        <span>Mensaje</span>
        <textarea formControlName="mensaje" rows="6"></textarea>
      </label>
      <div>
        <button class="btn" type="submit" [disabled]="enviando()">{{ enviando() ? 'Enviando…' : 'Enviar correo' }}</button>
      </div>
      @if (ultimo()) { <p class="tenue">{{ ultimo() }}</p> }
    </form>
  `,
  styles: `
    .sobre {
      max-width: 640px; display: grid; gap: 1rem; background: var(--superficie); padding: 1.5rem;
      border: 1px solid var(--linea); border-radius: var(--r-panel);
      border-image: repeating-linear-gradient(135deg, var(--primario) 0 14px, var(--superficie) 14px 22px, var(--peligro) 22px 36px, var(--superficie) 36px 44px) 8;
      border-width: 8px; border-style: solid;
    }
    small.falla { color: var(--peligro); }
  `,
})
export class Correo {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly enviando = signal(false);
  protected readonly ultimo = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    destinatario: ['', [Validators.required, Validators.email]],
    asunto: ['Prueba de la API de Farmacia 7CM2', [Validators.required, Validators.maxLength(150)]],
    mensaje: ['Si recibes este mensaje, el envío de correos de la farmacia funciona.', Validators.required],
  });

  enviar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.enviando.set(true);
    this.api.post<Mensaje>('/api/correos/prueba', this.form.getRawValue()).subscribe({
      next: m => { this.enviando.set(false); this.avisos.ok(m.mensaje); this.ultimo.set(`${m.mensaje}.`); },
      error: e => { this.enviando.set(false); this.avisos.error(e); },
    });
  }
}
