import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './core/auth.service';
import { authGuard, inicioDe, invitadoGuard, rolGuard } from './core/guards';
import { Rol } from './core/models';
import { CATALOGOS } from './features/inventario/catalogos';

const ADMIN: Rol[] = ['ADMIN'];
const TODOS: Rol[] = ['ADMIN', 'EMPLEADO'];
const t = (pagina: string) => `${pagina} | Farmacia 7CM2`;

export const routes: Routes = [
  { path: 'login', canActivate: [invitadoGuard], title: t('Entrar'), loadComponent: () => import('./features/auth/login').then(m => m.Login) },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [rolGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      // Cada rol empieza en su pantalla: el empleado en el mostrador, el administrador en el panel.
      { path: '', pathMatch: 'full', redirectTo: () => inicioDe(inject(AuthService).rol()) },
      // Operación diaria: administrador y empleado (cada pantalla se adapta al rol).
      { path: 'panel', title: t('Panel'), data: { roles: TODOS }, loadComponent: () => import('./features/panel/panel').then(m => m.Panel) },
      { path: 'venta', title: t('Mostrador'), data: { roles: TODOS }, loadComponent: () => import('./features/ventas/punto-venta').then(m => m.PuntoVenta) },
      { path: 'ventas', title: t('Ventas'), data: { roles: TODOS }, loadComponent: () => import('./features/ventas/ventas').then(m => m.Ventas) },
      { path: 'lotes', title: t('Lotes'), data: { roles: TODOS }, loadComponent: () => import('./features/inventario/lotes').then(m => m.Lotes) },
      { path: 'medicamentos', title: t('Medicamentos'), data: { roles: TODOS, catalogo: CATALOGOS['medicamentos'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'clientes', title: t('Clientes'), data: { roles: TODOS, catalogo: CATALOGOS['clientes'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      // Gestión: sólo administrador.
      { path: 'categorias', title: t('Categorías'), data: { roles: ADMIN, catalogo: CATALOGOS['categorias'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'proveedores', title: t('Proveedores'), data: { roles: ADMIN, catalogo: CATALOGOS['proveedores'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'empleados', title: t('Empleados'), data: { roles: ADMIN }, loadComponent: () => import('./features/personas/empleados').then(m => m.Empleados) },
      { path: 'usuarios', title: t('Usuarios'), data: { roles: ADMIN, catalogo: CATALOGOS['usuarios'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'archivos', title: t('Archivos'), data: { roles: ADMIN }, loadComponent: () => import('./features/documentos/archivos').then(m => m.Archivos) },
      { path: 'reportes', title: t('Reportes'), data: { roles: ADMIN }, loadComponent: () => import('./features/documentos/reportes').then(m => m.Reportes) },
      { path: 'correo', title: t('Correo de prueba'), data: { roles: ADMIN }, loadComponent: () => import('./features/documentos/correo').then(m => m.Correo) },
    ],
  },
  { path: '**', redirectTo: '' },
];
