import { HttpClient, HttpErrorResponse, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

/** Acceso genérico a la API REST de la farmacia. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  get<T>(ruta: string, params?: Record<string, string | number | boolean>): Observable<T> {
    return this.http.get<T>(this.base + ruta, { params: params ? new HttpParams({ fromObject: params }) : undefined });
  }

  post<T>(ruta: string, cuerpo: unknown): Observable<T> {
    return this.http.post<T>(this.base + ruta, cuerpo);
  }

  put<T>(ruta: string, cuerpo: unknown): Observable<T> {
    return this.http.put<T>(this.base + ruta, cuerpo);
  }

  patch<T>(ruta: string, cuerpo: unknown = {}): Observable<T> {
    return this.http.patch<T>(this.base + ruta, cuerpo);
  }

  delete(ruta: string): Observable<void> {
    return this.http.delete<void>(this.base + ruta);
  }

  /** Descarga un archivo protegido (PDF o adjunto) con el token de la sesión. */
  archivo(ruta: string, params?: Record<string, string>): Observable<{ blob: Blob; nombre: string }> {
    return this.http.get(this.base + ruta, {
      responseType: 'blob', observe: 'response',
      params: params ? new HttpParams({ fromObject: params }) : undefined,
    }).pipe(map((r: HttpResponse<Blob>) => ({ blob: r.body as Blob, nombre: nombreArchivo(r) })));
  }

  /** Genera un PDF en la API y lo muestra en una pestaña nueva. Llamar directo desde el clic. */
  verPdf(ruta: string, params?: Record<string, string>): Promise<void> {
    const pestana = pestanaParaPdf();
    return new Promise((resolver, rechazar) => this.archivo(ruta, params).subscribe({
      next: r => { entregarArchivo(r.blob, r.nombre, pestana); resolver(); },
      error: e => { pestana?.close(); rechazar(e); },
    }));
  }
}

function nombreArchivo(r: HttpResponse<Blob>): string {
  const cd = r.headers.get('Content-Disposition') ?? '';
  const utf = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (utf) return decodeURIComponent(utf[1]);
  const simple = /filename="?([^";]+)"?/i.exec(cd);
  return simple ? simple[1] : 'archivo';
}

/**
 * Entrega un archivo descargado. Si se pasa una pestaña abierta de antemano (en el mismo clic,
 * para que el navegador no la bloquee) el PDF se muestra ahí; si no, se descarga.
 */
export function entregarArchivo(blob: Blob, nombre: string, pestana?: Window | null): void {
  const url = URL.createObjectURL(blob);
  if (pestana && !pestana.closed) {
    pestana.location.href = url;
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 120_000);
}

/** Abre una pestaña vacía en el momento del clic para mostrar después un PDF. */
export function pestanaParaPdf(): Window | null {
  const w = window.open('', '_blank');
  if (w) {
    w.document.title = 'Generando PDF…';
    w.document.body.style.font = '16px system-ui, sans-serif';
    w.document.body.textContent = 'Generando el PDF, espera un momento…';
  }
  return w;
}

/** Convierte un error HTTP en un mensaje claro para la persona usuaria. */
export async function mensajeError(error: unknown): Promise<string> {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No hay conexión con el servidor. Revisa tu internet o espera a que la API despierte (puede tardar un minuto).';
    let cuerpo = error.error;
    if (cuerpo instanceof Blob) {
      try { cuerpo = JSON.parse(await cuerpo.text()); } catch { cuerpo = null; }
    }
    if (cuerpo && typeof cuerpo.mensaje === 'string') return cuerpo.mensaje;
    if (error.status === 403) return 'Tu rol no tiene permiso para esta operación.';
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}
