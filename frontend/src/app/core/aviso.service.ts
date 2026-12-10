import { Injectable, signal } from '@angular/core';
import { mensajeError } from './api.service';

export interface Aviso { id: number; texto: string; tipo: 'ok' | 'error'; }

/** Mensajes breves de confirmación o error que aparecen y se retiran solos. */
@Injectable({ providedIn: 'root' })
export class AvisoService {
  readonly avisos = signal<Aviso[]>([]);
  private siguiente = 1;

  ok(texto: string): void {
    this.mostrar(texto, 'ok');
  }

  async error(error: unknown): Promise<void> {
    this.mostrar(typeof error === 'string' ? error : await mensajeError(error), 'error');
  }

  cerrar(id: number): void {
    this.avisos.update(a => a.filter(x => x.id !== id));
  }

  private mostrar(texto: string, tipo: Aviso['tipo']): void {
    const id = this.siguiente++;
    this.avisos.update(a => [...a, { id, texto, tipo }]);
    setTimeout(() => this.cerrar(id), tipo === 'error' ? 7000 : 3500);
  }
}
