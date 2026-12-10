import { Routes } from '@angular/router';
import { adminGuard, authGuard, invitadoGuard } from './core/guards';
import { CATALOGOS } from './paginas/catalogos';

export const routes: Routes = [
  { path: 'login', canActivate: [invitadoGuard], title: 'Entrar | Farmacia 7CM2', loadComponent: () => import('./paginas/login').then(m => m.Login) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'panel' },
      { path: 'panel', title: 'Panel | Farmacia 7CM2', loadComponent: () => import('./paginas/panel').then(m => m.Panel) },
      { path: 'venta', title: 'Punto de venta | Farmacia 7CM2', loadComponent: () => import('./paginas/punto-venta').then(m => m.PuntoVenta) },
      { path: 'ventas', title: 'Ventas | Farmacia 7CM2', loadComponent: () => import('./paginas/ventas').then(m => m.Ventas) },
      { path: 'lotes', title: 'Lotes | Farmacia 7CM2', loadComponent: () => import('./paginas/lotes').then(m => m.Lotes) },
      { path: 'medicamentos', title: 'Medicamentos | Farmacia 7CM2', data: { catalogo: CATALOGOS['medicamentos'] }, loadComponent: () => import('./paginas/catalogo').then(m => m.Catalogo) },
      { path: 'categorias', title: 'Categorías | Farmacia 7CM2', data: { catalogo: CATALOGOS['categorias'] }, loadComponent: () => import('./paginas/catalogo').then(m => m.Catalogo) },
      { path: 'proveedores', title: 'Proveedores | Farmacia 7CM2', data: { catalogo: CATALOGOS['proveedores'] }, loadComponent: () => import('./paginas/catalogo').then(m => m.Catalogo) },
      { path: 'clientes', title: 'Clientes | Farmacia 7CM2', data: { catalogo: CATALOGOS['clientes'] }, loadComponent: () => import('./paginas/catalogo').then(m => m.Catalogo) },
      { path: 'empleados', title: 'Empleados | Farmacia 7CM2', loadComponent: () => import('./paginas/empleados').then(m => m.Empleados) },
      { path: 'usuarios', title: 'Usuarios | Farmacia 7CM2', canActivate: [adminGuard], data: { catalogo: CATALOGOS['usuarios'] }, loadComponent: () => import('./paginas/catalogo').then(m => m.Catalogo) },
      { path: 'archivos', title: 'Archivos | Farmacia 7CM2', loadComponent: () => import('./paginas/archivos').then(m => m.Archivos) },
      { path: 'reportes', title: 'Reportes | Farmacia 7CM2', loadComponent: () => import('./paginas/reportes').then(m => m.Reportes) },
      { path: 'correo', title: 'Correo de prueba | Farmacia 7CM2', canActivate: [adminGuard], loadComponent: () => import('./paginas/correo').then(m => m.Correo) },
    ],
  },
  { path: '**', redirectTo: '' },
];
