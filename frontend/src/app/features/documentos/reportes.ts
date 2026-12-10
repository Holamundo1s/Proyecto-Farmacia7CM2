import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { hoyIso } from '../../core/formato';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-reportes',
  imports: [FormsModule, RouterLink],
  template: `
    <header class="cabecera">
      <div>
        <h1>Reportes en PDF</h1>
        <p>La API genera cada documento al momento con los datos de la base. Se abren en una pestaña nueva para imprimir o guardar.</p>
      </div>
    </header>

    <div class="hojas">
      <article class="hoja">
        <div class="hoja-cab"><h2>Inventario por lote</h2><span class="formato">Carta horizontal</span></div>
        <p>Todos los lotes con su existencia, proveedor, caducidad y estado, agrupados para revisar el anaquel.</p>
        <button class="btn" type="button" (click)="inventario()" [disabled]="generando() === 'inv'">{{ generando() === 'inv' ? 'Generando…' : 'Generar inventario' }}</button>
      </article>

      <article class="hoja">
        <div class="hoja-cab"><h2>Ventas del periodo</h2><span class="formato">Carta</span></div>
        <p>Cada venta del rango con cliente, empleado y total, más el ingreso acumulado.</p>
        <div class="rango">
          <label class="campo"><span>Desde</span><input type="date" [(ngModel)]="desde" [max]="hasta" /></label>
          <label class="campo"><span>Hasta</span><input type="date" [(ngModel)]="hasta" [min]="desde" /></label>
        </div>
        <button class="btn" type="button" (click)="ventas()" [disabled]="generando() === 'ven' || !desde || !hasta">{{ generando() === 'ven' ? 'Generando…' : 'Generar reporte de ventas' }}</button>
      </article>

      <article class="hoja">
        <div class="hoja-cab"><h2>Ticket de una venta</h2><span class="formato">Media carta</span></div>
        <p>El comprobante que recibe el cliente por correo, con su PDF adjunto. Se abre desde el detalle de cada venta.</p>
        <a class="btn sec" routerLink="/ventas">Ir a ventas</a>
      </article>

      <article class="hoja">
        <div class="hoja-cab"><h2>Documentación de la API</h2><span class="formato">Swagger</span></div>
        <p>Todos los servicios REST con sus ejemplos. Para probarlos, entra con <em>POST /api/auth/login</em> y pega el token en <em>Authorize</em>.</p>
        <a class="btn sec" [href]="docs" target="_blank" rel="noopener">Abrir documentación</a>
      </article>
    </div>
  `,
  styles: `
    .hojas { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.25rem; }
    .hoja {
      display: grid; gap: 0.9rem; align-content: start; justify-items: start;
      background: var(--superficie); border: 1px solid var(--linea); border-radius: 3px; padding: 1.25rem 1.25rem 1.4rem;
      box-shadow: 4px 4px 0 var(--linea-suave);
    }
    .hoja-cab { display: grid; gap: 0.2rem; width: 100%; padding-bottom: 0.6rem; border-bottom: 2px solid var(--tinta); }
    .formato { font-size: var(--t-xs); color: var(--tinta-2); }
    .hoja p { color: var(--tinta-2); max-width: 46ch; }
    .rango { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; width: 100%; }
    em { font-style: normal; font-weight: 700; color: var(--tinta); }
  `,
})
export class Reportes {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly docs = `${environment.apiUrl}/swagger-ui.html`;
  protected readonly generando = signal<'' | 'inv' | 'ven'>('');
  protected desde = hoyIso().slice(0, 8) + '01';
  protected hasta = hoyIso();

  inventario(): void {
    this.generando.set('inv');
    this.api.verPdf('/api/reportes/inventario/pdf')
      .catch(e => this.avisos.error(e))
      .finally(() => this.generando.set(''));
  }

  ventas(): void {
    if (this.desde > this.hasta) {
      this.avisos.error('La fecha inicial debe ser anterior o igual a la final.');
      return;
    }
    this.generando.set('ven');
    this.api.verPdf('/api/reportes/ventas/pdf', { desde: this.desde, hasta: this.hasta })
      .catch(e => this.avisos.error(e))
      .finally(() => this.generando.set(''));
  }
}
