import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, from, retry, switchMap, throwError, timer } from 'rxjs';

/** Error de la API ya traducido a un mensaje que se puede mostrar tal cual. */
export class ErrorApi extends Error {
  constructor(readonly status: number, mensaje: string, readonly ruta: string) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

const MENSAJES: Record<number, string> = {
  0: 'No hay conexión con el servidor. Revisa tu internet o espera a que la API despierte (puede tardar un minuto).',
  401: 'Tu sesión terminó. Vuelve a entrar.',
  403: 'Tu rol no tiene permiso para esta operación.',
  404: 'El registro ya no existe. Recarga la página.',
  413: 'El archivo es demasiado grande.',
  429: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
  502: 'El servidor de correo no respondió. Inténtalo más tarde.',
};

/**
 * Manejo centralizado de errores HTTP:
 * - reintenta una vez las consultas GET que fallan por falta de conexión (la API gratuita tarda en despertar);
 * - convierte cualquier error en ErrorApi con el mensaje del backend o uno claro según el código.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    retry({
      count: req.method === 'GET' ? 1 : 0,
      delay: (e: HttpErrorResponse) => (e.status === 0 ? timer(2500) : throwError(() => e)),
    }),
    catchError((e: unknown) => {
      if (!(e instanceof HttpErrorResponse)) return throwError(() => e);
      return from(leerMensaje(e)).pipe(switchMap(m => throwError(() => new ErrorApi(e.status, m, req.url))));
    }),
  );

async function leerMensaje(e: HttpErrorResponse): Promise<string> {
  let cuerpo: unknown = e.error;
  if (cuerpo instanceof Blob) {
    try { cuerpo = JSON.parse(await cuerpo.text()); } catch { cuerpo = null; }
  }
  const mensaje = (cuerpo as { mensaje?: unknown } | null)?.mensaje;
  if (typeof mensaje === 'string' && mensaje.trim() && e.status !== 0) return mensaje;
  return MENSAJES[e.status] ?? (e.status >= 500 ? 'El servidor tuvo un problema. Inténtalo de nuevo en un momento.' : 'No se pudo completar la operación.');
}
