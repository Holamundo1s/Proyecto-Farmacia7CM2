import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Rol } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() && auth.token ? true : inject(Router).createUrlTree(['/login']);
};

/**
 * Deja pasar sólo a los roles listados en `data.roles` de la ruta.
 * Si el rol no tiene acceso, regresa a la pantalla de inicio de ese rol.
 */
export const rolGuard: CanActivateFn = ruta => {
  const auth = inject(AuthService);
  const roles = (ruta.data['roles'] ?? []) as Rol[];
  return roles.length === 0 || auth.tieneRol(...roles) ? true : inject(Router).createUrlTree([inicioDe(auth.rol())]);
};

export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() ? inject(Router).createUrlTree([inicioDe(auth.rol())]) : true;
};

/** El empleado empieza en el mostrador; el administrador, en el panel. */
export function inicioDe(rol: Rol | null): string {
  return rol === 'EMPLEADO' ? '/venta' : '/panel';
}
