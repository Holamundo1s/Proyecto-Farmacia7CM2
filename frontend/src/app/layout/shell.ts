import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { environment } from '../../environments/environment';

interface Enlace { ruta: string; texto: string; soloAdmin?: boolean; }
interface Grupo { titulo: string; enlaces: Enlace[]; }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="marco" [class.abierto]="menuAbierto()">
      <header class="barra-movil">
        <button type="button" class="btn liso" (click)="menuAbierto.set(!menuAbierto())" [attr.aria-expanded]="menuAbierto()" aria-controls="menu">Menú</button>
        <span class="marca-chica">Farmacia 7CM2</span>
      </header>

      <nav id="menu" class="lateral" aria-label="Secciones">
        <a routerLink="/panel" class="marca">
          <span class="cruz" aria-hidden="true"></span>
          <span><strong>Farmacia</strong> 7CM2</span>
        </a>

        @for (g of grupos; track g.titulo) {
          <div class="grupo">
            <p class="grupo-titulo">{{ g.titulo }}</p>
            @for (e of g.enlaces; track e.ruta) {
              @if (!e.soloAdmin || auth.esAdmin()) {
                <a [routerLink]="e.ruta" routerLinkActive="activo">{{ e.texto }}</a>
              }
            }
            @if (g.titulo === 'Documentos') {
              <a [href]="docs" target="_blank" rel="noopener">Documentación de la API</a>
            }
          </div>
        }

        <div class="pie">
          <p class="estado-api" [class.caida]="api() === 'caida'">
            <span class="punto" aria-hidden="true"></span>
            @switch (api()) {
              @case ('ok') { API en línea }
              @case ('caida') { API sin respuesta }
              @default { Conectando con la API… }
            }
          </p>
          @if (auth.usuario(); as u) {
            <div class="quien">
              <strong>{{ u.nombreEmpleado || u.username }}</strong>
              <span class="sello {{ u.rol }}">{{ u.rol === 'ADMIN' ? 'Administrador' : 'Empleado' }}</span>
            </div>
          }
          <button type="button" class="btn sec chico" (click)="auth.cerrar()">Cerrar sesión</button>
        </div>
      </nav>

      <main class="contenido">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .marco { display: grid; grid-template-columns: 248px 1fr; min-height: 100vh; }
    .lateral {
      position: sticky; top: 0; height: 100vh; overflow-y: auto;
      display: flex; flex-direction: column; gap: 0.8rem;
      padding: 1rem 0.9rem; background: var(--blanco); border-right: 1px solid var(--linea);
    }
    .marca { display: flex; align-items: center; gap: 0.6rem; color: var(--tinta); text-decoration: none; font-family: var(--f-caja); font-size: 1.35rem; padding: 0 0.4rem 0.4rem; }
    .marca strong { color: var(--verde); }
    .cruz {
      width: 30px; height: 30px; border-radius: 7px; background: var(--verde); position: relative; flex: none;
    }
    .cruz::before, .cruz::after { content: ''; position: absolute; background: #fff; left: 50%; top: 50%; transform: translate(-50%, -50%); }
    .cruz::before { width: 18px; height: 6px; }
    .cruz::after { width: 6px; height: 18px; }
    .grupo { display: grid; gap: 1px; }
    .grupo-titulo { font-family: var(--f-caja); font-weight: 600; color: var(--tinta-suave); font-size: var(--t-xs); padding: 0 0.6rem 0.25rem; }
    .grupo a {
      display: block; padding: 0.32rem 0.6rem; border-radius: var(--r-control);
      color: var(--tinta); text-decoration: none; border-left: 3px solid transparent;
    }
    .grupo a:hover { background: var(--papel); }
    .grupo a.activo { background: var(--verde-claro); border-left-color: var(--verde); font-weight: 700; color: var(--verde-hondo); }
    .pie { margin-top: auto; display: grid; gap: 0.5rem; padding: 0.7rem 0.4rem 0; border-top: 1px solid var(--linea-suave); }
    .quien { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
    .estado-api { display: flex; align-items: center; gap: 0.45rem; font-size: var(--t-xs); color: var(--tinta-suave); }
    .punto { width: 8px; height: 8px; border-radius: 50%; background: var(--verde); }
    .estado-api.caida .punto { background: var(--rojo); }
    .contenido { padding: 2rem clamp(1rem, 3vw, 2.5rem) 4rem; min-width: 0; max-width: 1280px; }
    .barra-movil { display: none; }

    @media (max-width: 860px) {
      .marco { grid-template-columns: 1fr; }
      .barra-movil {
        display: flex; align-items: center; gap: 0.5rem; position: sticky; top: 0; z-index: 20;
        padding: 0.5rem 1rem; background: var(--blanco); border-bottom: 1px solid var(--linea);
      }
      .marca-chica { font-family: var(--f-caja); font-weight: 700; font-size: 1.1rem; }
      .lateral { display: none; position: fixed; inset: 52px 0 0 0; height: auto; z-index: 19; }
      .abierto .lateral { display: flex; }
      .contenido { padding: 1.25rem 1rem 3rem; }
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly menuAbierto = signal(false);
  protected readonly api = signal<'?' | 'ok' | 'caida'>('?');
  protected readonly docs = `${environment.apiUrl}/swagger-ui.html`;

  protected readonly grupos: Grupo[] = [
    { titulo: 'Mostrador', enlaces: [
      { ruta: '/panel', texto: 'Panel' },
      { ruta: '/venta', texto: 'Punto de venta' },
      { ruta: '/ventas', texto: 'Ventas' },
    ] },
    { titulo: 'Inventario', enlaces: [
      { ruta: '/lotes', texto: 'Lotes y caducidades' },
      { ruta: '/medicamentos', texto: 'Medicamentos' },
      { ruta: '/categorias', texto: 'Categorías' },
      { ruta: '/proveedores', texto: 'Proveedores' },
    ] },
    { titulo: 'Personas', enlaces: [
      { ruta: '/clientes', texto: 'Clientes' },
      { ruta: '/empleados', texto: 'Empleados' },
      { ruta: '/usuarios', texto: 'Usuarios y accesos', soloAdmin: true },
    ] },
    { titulo: 'Documentos', enlaces: [
      { ruta: '/reportes', texto: 'Reportes PDF' },
      { ruta: '/archivos', texto: 'Archivos' },
      { ruta: '/correo', texto: 'Correo de prueba', soloAdmin: true },
    ] },
  ];

  constructor() {
    inject(Router).events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.menuAbierto.set(false));
    inject(HttpClient).get(`${environment.apiUrl}/health`).subscribe({
      next: () => this.api.set('ok'),
      error: () => this.api.set('caida'),
    });
  }
}
