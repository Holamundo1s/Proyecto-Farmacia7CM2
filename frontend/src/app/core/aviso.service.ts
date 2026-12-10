import { Injectable, signal } from '@angular/core';
import { mensajeError } from './api.service';

export interface Aviso { id: number; texto: string; tipo: 'ok' | 'error'; }

/** Mensajes breves de confirmación o error que aparecen y se retiran solos. */
@Injectable({ providedIn: 'root' })
export class AvisoService {
  readonly avisos = signal<Aviso[]>([]);
  private siguiente = 1;

  ok(texto: string, duracion = 3500): void {
    this.mostrar(texto, 'ok', duracion);
  }

  error(error: unknown): void {
    this.mostrar(typeof error === 'string' ? error : mensajeError(error), 'error', 7000);
  }

  cerrar(id: number): void {
    this.avisos.update(a => a.filter(x => x.id !== id));
  }

  private mostrar(texto: string, tipo: Aviso['tipo'], duracion: number): void {
    const id = this.siguiente++;
    // Como máximo tres a la vez: al agregar muchos productos seguidos no se tapa la pantalla.
    this.avisos.update(a => [...a.filter(x => x.texto !== texto), { id, texto, tipo }].slice(-3));
    setTimeout(() => this.cerrar(id), duracion);
  }
}
