import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';
import { ErrorApi } from './error.interceptor';

/** Agrega el token JWT a las peticiones a la API y cierra la sesión si el servidor la rechaza. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const esApi = req.url.startsWith(environment.apiUrl);
  const token = esApi ? auth.token : null;
  const peticion = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(peticion).pipe(
    catchError((error: unknown) => {
      if (esApi && error instanceof ErrorApi && error.status === 401 && !req.url.endsWith('/api/auth/login')) {
        auth.cerrar('expirada');
      }
      return throwError(() => error);
    }),
  );
};
