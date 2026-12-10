import { Routes } from '@angular/router';
import { adminGuard, authGuard, invitadoGuard } from './core/guards';
import { CATALOGOS } from './features/inventario/catalogos';

export const routes: Routes = [
  { path: 'login', canActivate: [invitadoGuard], title: 'Entrar | Farmacia 7CM2', loadComponent: () => import('./features/auth/login').then(m => m.Login) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'panel' },
      { path: 'panel', title: 'Panel | Farmacia 7CM2', loadComponent: () => import('./features/panel/panel').then(m => m.Panel) },
      { path: 'venta', title: 'Punto de venta | Farmacia 7CM2', loadComponent: () => import('./features/ventas/punto-venta').then(m => m.PuntoVenta) },
      { path: 'ventas', title: 'Ventas | Farmacia 7CM2', loadComponent: () => import('./features/ventas/ventas').then(m => m.Ventas) },
      { path: 'lotes', title: 'Lotes | Farmacia 7CM2', loadComponent: () => import('./features/inventario/lotes').then(m => m.Lotes) },
      { path: 'medicamentos', title: 'Medicamentos | Farmacia 7CM2', data: { catalogo: CATALOGOS['medicamentos'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'categorias', title: 'Categorías | Farmacia 7CM2', data: { catalogo: CATALOGOS['categorias'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'proveedores', title: 'Proveedores | Farmacia 7CM2', data: { catalogo: CATALOGOS['proveedores'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'clientes', title: 'Clientes | Farmacia 7CM2', data: { catalogo: CATALOGOS['clientes'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'empleados', title: 'Empleados | Farmacia 7CM2', loadComponent: () => import('./features/personas/empleados').then(m => m.Empleados) },
      { path: 'usuarios', title: 'Usuarios | Farmacia 7CM2', canActivate: [adminGuard], data: { catalogo: CATALOGOS['usuarios'] }, loadComponent: () => import('./features/inventario/catalogo').then(m => m.Catalogo) },
      { path: 'archivos', title: 'Archivos | Farmacia 7CM2', loadComponent: () => import('./features/documentos/archivos').then(m => m.Archivos) },
      { path: 'reportes', title: 'Reportes | Farmacia 7CM2', loadComponent: () => import('./features/documentos/reportes').then(m => m.Reportes) },
      { path: 'correo', title: 'Correo de prueba | Farmacia 7CM2', canActivate: [adminGuard], loadComponent: () => import('./features/documentos/correo').then(m => m.Correo) },
    ],
  },
  { path: '**', redirectTo: '' },
];
