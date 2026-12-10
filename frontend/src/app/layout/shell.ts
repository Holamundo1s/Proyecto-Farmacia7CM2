import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { environment } from '../../environments/environment';
import { Buscador } from '../shared/componentes/buscador';

interface Enlace { ruta: string; texto: string; soloAdmin?: boolean; }
interface Grupo { titulo: string; enlaces: Enlace[]; }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Buscador],
  host: { '(document:keydown.escape)': 'menuAbierto.set(false)' },
  template: `
    <a class="saltar" href="#contenido">Saltar al contenido</a>
    <header class="barra">
      <button type="button" class="btn liso menu-btn" (click)="menuAbierto.set(!menuAbierto())"
              [attr.aria-expanded]="menuAbierto()" aria-controls="menu">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        <span class="sr-only">Menú</span>
      </button>
      <a routerLink="/panel" class="marca" aria-label="Farmacia 7CM2, ir al panel">
        <span class="cruz" aria-hidden="true"></span>
        <span class="marca-txt">Farmacia <b>7CM2</b></span>
      </a>
      <app-buscador class="buscador" />
      <div class="sesion">
        <span class="estado-api" [class.caida]="api() === 'caida'" [class.espera]="api() === '?'"
              [title]="api() === 'ok' ? 'API en línea' : api() === 'caida' ? 'API sin respuesta' : 'Conectando con la API'">
          <span class="punto" aria-hidden="true"></span>
          <span class="api-txt">{{ api() === 'ok' ? 'En línea' : api() === 'caida' ? 'Sin conexión' : 'Conectando' }}</span>
        </span>
        @if (auth.usuario(); as u) {
          <span class="quien">
            <span class="inicial" aria-hidden="true">{{ (u.nombreEmpleado || u.username)[0] }}</span>
            <span class="quien-txt">
              <strong>{{ u.nombreEmpleado || u.username }}</strong>
              <small>{{ u.rol === 'ADMIN' ? 'Administrador' : 'Empleado' }}</small>
            </span>
          </span>
        }
        <button type="button" class="btn sec chico" (click)="auth.cerrar()">Salir</button>
      </div>
    </header>

    <div class="marco" [class.abierto]="menuAbierto()">
      <nav id="menu" class="lateral" aria-label="Secciones">
        @for (g of grupos; track g.titulo) {
          <div class="grupo" role="group" [attr.aria-label]="g.titulo">
            <p class="grupo-titulo" aria-hidden="true">{{ g.titulo }}</p>
            @for (e of g.enlaces; track e.ruta) {
              @if (!e.soloAdmin || auth.esAdmin()) {
                <a [routerLink]="e.ruta" routerLinkActive="activo" ariaCurrentWhenActive="page">{{ e.texto }}</a>
              }
            }
            @if (g.titulo === 'Documentos') {
              <a [href]="docs" target="_blank" rel="noopener">Documentación de la API <span class="sr-only">(abre en otra pestaña)</span></a>
            }
          </div>
        }
      </nav>
      @if (menuAbierto()) { <div class="velo" (click)="menuAbierto.set(false)" aria-hidden="true"></div> }

      <main id="contenido" class="contenido" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .saltar { position: absolute; left: 1rem; top: -4rem; z-index: 60; background: var(--tinta); color: #fff; padding: 0.6rem 1rem; border-radius: var(--r-control); }
    .saltar:focus { top: 0.75rem; }

    .barra {
      position: sticky; top: 0; z-index: 30; display: flex; align-items: center; gap: 1.25rem;
      height: 68px; padding: 0 1.25rem; background: rgba(255,255,255,0.92); backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--linea);
    }
    .marca { display: flex; align-items: center; gap: 0.6rem; color: var(--tinta); text-decoration: none; width: 212px; flex: none; }
    .marca-txt { font-family: var(--f-titulo); font-weight: 700; font-size: 1.2rem; letter-spacing: -0.02em; }
    .marca-txt b { color: var(--primario); font-weight: 800; }
    .cruz { width: 32px; height: 32px; border-radius: 9px; background: var(--primario); position: relative; flex: none; }
    .cruz::before, .cruz::after { content: ''; position: absolute; background: #fff; left: 50%; top: 50%; transform: translate(-50%, -50%); border-radius: 2px; }
    .cruz::before { width: 18px; height: 6px; } .cruz::after { width: 6px; height: 18px; }
    .buscador { flex: 1; }
    .sesion { display: flex; align-items: center; gap: 1rem; margin-left: auto; }
    .estado-api { display: flex; align-items: center; gap: 0.4rem; font-size: var(--t-xs); color: var(--tinta-2); }
    .punto { width: 9px; height: 9px; border-radius: 50%; background: var(--primario); box-shadow: 0 0 0 3px var(--primario-claro); }
    .espera .punto { background: var(--alerta); box-shadow: 0 0 0 3px var(--alerta-claro); }
    .caida .punto { background: var(--peligro); box-shadow: 0 0 0 3px var(--peligro-claro); }
    .quien { display: flex; align-items: center; gap: 0.6rem; }
    .inicial {
      width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
      background: var(--primario-claro); color: var(--primario-hondo); font: 700 1rem var(--f-titulo); text-transform: uppercase;
    }
    .quien-txt { display: grid; line-height: 1.2; }
    .quien-txt small { color: var(--tinta-2); font-size: 0.8rem; }
    .menu-btn { display: none; width: 2.75rem; padding: 0; }
    .menu-btn svg { width: 1.5rem; height: 1.5rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }

    .marco { display: grid; grid-template-columns: 244px minmax(0, 1fr); }
    .lateral {
      position: sticky; top: 68px; height: calc(100vh - 68px); overflow-y: auto;
      display: flex; flex-direction: column; gap: 1.1rem; padding: 1.5rem 0.9rem 2rem 1.1rem;
    }
    .grupo { display: grid; gap: 2px; }
    .grupo-titulo { font: 600 0.8rem var(--f-texto); color: var(--tinta-2); padding: 0 0.75rem 0.3rem; }
    .grupo a {
      display: block; padding: 0.5rem 0.75rem; border-radius: var(--r-control);
      color: var(--tinta); text-decoration: none; font-weight: 500;
      transition: background var(--rapido), color var(--rapido);
    }
    .grupo a:hover { background: var(--neutro-claro); color: var(--tinta); }
    .grupo a.activo { background: var(--superficie); color: var(--primario-hondo); font-weight: 600; box-shadow: inset 3px 0 0 var(--primario), 0 1px 2px rgba(15,50,44,0.08); }
    .contenido { padding: 2rem clamp(1rem, 3vw, 2.75rem) 4rem 1.25rem; min-width: 0; max-width: 1320px; outline: none; }
    .velo { display: none; }

    @media (max-width: 1100px) {
      .api-txt, .quien-txt { display: none; }
      .marca { width: auto; }
    }
    @media (max-width: 860px) {
      .barra { gap: 0.6rem; padding: 0 0.75rem; height: auto; min-height: 64px; flex-wrap: wrap; padding-block: 0.6rem; }
      .menu-btn { display: inline-flex; }
      .buscador { order: 5; flex-basis: 100%; max-width: none; }
      .estado-api { display: none; }
      .marco { grid-template-columns: 1fr; }
      .lateral {
        position: fixed; top: 0; left: 0; bottom: 0; height: 100vh; width: min(300px, 85vw); z-index: 50;
        background: var(--superficie); box-shadow: var(--sombra-flotante);
        transform: translateX(-105%); transition: transform 200ms ease-out; padding-top: 1.25rem;
      }
      .abierto .lateral { transform: none; }
      .velo { display: block; position: fixed; inset: 0; z-index: 45; background: rgba(15, 31, 28, 0.45); }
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
