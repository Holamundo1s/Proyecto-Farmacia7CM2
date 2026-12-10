import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginResponse, Usuario } from './models';

const CLAVE = 'farmacia.sesion';

interface Sesion { token: string; expiraEn: string; usuario: Usuario; }

/** Guarda la sesión (token JWT y usuario) y expone el rol para mostrar u ocultar acciones. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sesion = signal<Sesion | null>(this.leer());

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly esAdmin = computed(() => this.usuario()?.rol === 'ADMIN');
  readonly autenticado = computed(() => this.sesion() !== null);

  get token(): string | null {
    const s = this.sesion();
    if (s && new Date(s.expiraEn).getTime() <= Date.now()) {
      this.cerrar('expirada');
      return null;
    }
    return s?.token ?? null;
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/api/auth/login`, { username, password }).pipe(
      tap(r => this.guardar({ token: r.token, expiraEn: r.expiraEn, usuario: r.usuario })),
    );
  }

  cerrar(motivo?: 'expirada'): void {
    sessionStorage.removeItem(CLAVE);
    this.sesion.set(null);
    this.router.navigate(['/login'], motivo ? { queryParams: { sesion: motivo } } : {});
  }

  private guardar(s: Sesion): void {
    sessionStorage.setItem(CLAVE, JSON.stringify(s));
    this.sesion.set(s);
  }

  private leer(): Sesion | null {
    try {
      const s = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Sesion | null;
      return s && new Date(s.expiraEn).getTime() > Date.now() ? s : null;
    } catch {
      return null;
    }
  }
}
