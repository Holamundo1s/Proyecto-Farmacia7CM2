import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { environment } from '../../environments/environment';
import { Buscador } from '../shared/componentes/buscador';
import { CarritoService } from '../core/carrito.service';
import { Rol } from '../core/models';

interface Enlace { ruta: string; texto: string; externo?: boolean; carrito?: boolean; }
interface Grupo { titulo: string; enlaces: Enlace[]; }

/** Menú de cada rol: el empleado sólo ve lo que usa en el mostrador. */
const MENUS: Record<Rol, Grupo[]> = {
  ADMIN: [
    { titulo: 'Negocio', enlaces: [
      { ruta: '/panel', texto: 'Panel del negocio' },
      { ruta: '/reportes', texto: 'Reportes PDF' },
    ] },
    { titulo: 'Mostrador', enlaces: [
      { ruta: '/venta', texto: 'Punto de venta', carrito: true },
      { ruta: '/ventas', texto: 'Ventas y cancelaciones' },
    ] },
    { titulo: 'Inventario', enlaces: [
      { ruta: '/lotes', texto: 'Lotes y caducidades' },
      { ruta: '/medicamentos', texto: 'Medicamentos y precios' },
      { ruta: '/categorias', texto: 'Categorías' },
      { ruta: '/proveedores', texto: 'Proveedores' },
    ] },
    { titulo: 'Personas y accesos', enlaces: [
      { ruta: '/clientes', texto: 'Clientes' },
      { ruta: '/empleados', texto: 'Empleados' },
      { ruta: '/usuarios', texto: 'Usuarios y roles' },
    ] },
    { titulo: 'Sistema', enlaces: [
      { ruta: '/archivos', texto: 'Archivos' },
      { ruta: '/correo', texto: 'Correo de prueba' },
      { ruta: '/swagger-ui.html', texto: 'Documentación de la API', externo: true },
    ] },
  ],
  EMPLEADO: [
    { titulo: 'Mostrador', enlaces: [
      { ruta: '/venta', texto: 'Punto de venta', carrito: true },
      { ruta: '/ventas', texto: 'Tickets del día' },
      { ruta: '/clientes', texto: 'Clientes' },
    ] },
    { titulo: 'Consulta', enlaces: [
      { ruta: '/medicamentos', texto: 'Existencias y precios' },
      { ruta: '/lotes', texto: 'Caducidades' },
      { ruta: '/panel', texto: 'Alertas del anaquel' },
    ] },
  ],
};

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
      <a routerLink="/" class="marca" aria-label="Farmacia 7CM2, ir al inicio">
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
          <span class="quien" [class]="modo()">
            <span class="inicial" aria-hidden="true">{{ (u.nombreEmpleado || u.username)[0] }}</span>
            <span class="quien-txt">
              <strong>{{ u.nombreEmpleado || u.username }}</strong>
              <span class="modo-pill">{{ textoModo() }}</span>
            </span>
          </span>
        }
        <button type="button" class="btn sec chico" (click)="auth.cerrar()">Salir</button>
      </div>
    </header>

    <div class="marco" [class.abierto]="menuAbierto()">
      <nav id="menu" class="lateral" aria-label="Secciones">
        @if (auth.usuario(); as u) {
          <div class="credencial" [class]="modo()">
            <span class="banda" aria-hidden="true"></span>
            <p class="cred-modo">{{ textoModo() }}</p>
            <p class="cred-nombre">{{ u.nombreEmpleado || u.username }}</p>
            <p class="cred-alcance">{{ auth.esAdmin() ? 'Acceso completo: ventas, inventario, personal y reportes.' : 'Ventas en mostrador y consulta de existencias.' }}</p>
          </div>
        }
        @for (g of grupos(); track g.titulo) {
          <div class="grupo" role="group" [attr.aria-label]="g.titulo">
            <p class="grupo-titulo" aria-hidden="true">{{ g.titulo }}</p>
            @for (e of g.enlaces; track e.ruta) {
              @if (e.externo) {
                <a [href]="apiUrl + e.ruta" target="_blank" rel="noopener">{{ e.texto }} <span class="sr-only">(abre en otra pestaña)</span></a>
              } @else {
                <a [routerLink]="e.ruta" routerLinkActive="activo" ariaCurrentWhenActive="page">
                  {{ e.texto }}
                  @if (e.carrito && carrito.piezas()) {
                    <span class="cuenta-nav" [attr.aria-label]="carrito.piezas() + ' piezas en la cuenta'">{{ carrito.piezas() }}</span>
                  }
                </a>
              }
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
    .quien { display: flex; align-items: center; gap: 0.6rem; --modo: var(--modo-admin); --modo-claro: var(--modo-admin-claro); }
    .quien.mostrador, .credencial.mostrador { --modo: var(--modo-mostrador); --modo-claro: var(--modo-mostrador-claro); }
    .inicial {
      width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
      background: var(--modo-claro); color: var(--modo); font: 700 1rem var(--f-titulo); text-transform: uppercase;
      box-shadow: 0 0 0 2px var(--superficie), 0 0 0 4px var(--modo);
    }
    .quien-txt { display: grid; justify-items: start; gap: 0.15rem; line-height: 1.2; }
    .modo-pill { font-size: 0.75rem; font-weight: 700; padding: 0.05rem 0.5rem; border-radius: 999px; background: var(--modo); color: #fff; }
    .menu-btn { display: none; width: 2.75rem; padding: 0; }
    .menu-btn svg { width: 1.5rem; height: 1.5rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }

    .marco { display: grid; grid-template-columns: 244px minmax(0, 1fr); }
    .lateral {
      position: sticky; top: 68px; height: calc(100vh - 68px); overflow-y: auto;
      display: flex; flex-direction: column; gap: 1.1rem; padding: 1.5rem 0.9rem 2rem 1.1rem;
    }
    .credencial {
      --modo: var(--modo-admin); --modo-claro: var(--modo-admin-claro);
      position: relative; padding: 1.35rem 0.95rem 0.9rem; margin-bottom: 0.25rem;
      background: var(--superficie); border: 1px solid var(--linea); border-radius: 12px; box-shadow: var(--sombra-2);
      overflow: hidden;
    }
    .credencial .banda { position: absolute; inset: 0 0 auto; height: 8px; background: var(--modo); }
    .credencial .banda::after {
      content: ''; position: absolute; left: 50%; top: 14px; width: 34px; height: 5px; margin-left: -17px;
      border-radius: 3px; background: var(--linea);
    }
    .cred-modo { font: 800 1rem var(--f-titulo); color: var(--modo); letter-spacing: -0.01em; margin-top: 0.35rem; }
    .cred-nombre { font-weight: 600; margin-top: 0.1rem; }
    .cred-alcance { font-size: 0.8rem; color: var(--tinta-2); margin-top: 0.35rem; line-height: 1.35; }
    .lateral > * { flex-shrink: 0; }
    .grupo { display: grid; gap: 2px; }
    .grupo-titulo { font: 600 0.8rem var(--f-texto); color: var(--tinta-2); padding: 0 0.75rem 0.3rem; }
    .grupo a {
      display: block; padding: 0.5rem 0.75rem; border-radius: var(--r-control);
      color: var(--tinta); text-decoration: none; font-weight: 500;
      transition: background var(--rapido), color var(--rapido);
    }
    .grupo a:hover { background: var(--neutro-claro); color: var(--tinta); }
    .grupo a { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .cuenta-nav {
      min-width: 1.5rem; padding: 0 0.4rem; border-radius: 999px; text-align: center;
      background: var(--modo-mostrador); color: #fff; font: 700 0.75rem/1.35rem var(--f-texto);
      animation: late 300ms cubic-bezier(0.3, 1.6, 0.5, 1);
    }
    @keyframes late { from { transform: scale(0.5); } }
    .grupo a.activo { background: var(--superficie); color: var(--primario-hondo); font-weight: 600; box-shadow: inset 3px 0 0 var(--primario), 0 1px 2px rgba(15,50,44,0.08); }
    .contenido { padding: 2rem clamp(1rem, 3vw, 2.75rem) 4rem 1.25rem; min-width: 0; max-width: 1320px; outline: none; }
    .velo { display: none; }

    @media (max-width: 1100px) {
      .api-txt, .quien-txt strong { display: none; }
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
  protected readonly carrito = inject(CarritoService);
  protected readonly apiUrl = environment.apiUrl;
  protected readonly grupos = computed(() => MENUS[this.auth.rol() ?? 'EMPLEADO']);
  protected readonly modo = computed(() => (this.auth.esAdmin() ? 'admin' : 'mostrador'));
  protected readonly textoModo = computed(() => (this.auth.esAdmin() ? 'Modo administrador' : 'Modo mostrador'));

  constructor() {
    inject(Router).events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.menuAbierto.set(false));

    inject(HttpClient).get(`${environment.apiUrl}/health`).subscribe({
      next: () => this.api.set('ok'),
      error: () => this.api.set('caida'),
    });
  }
}
