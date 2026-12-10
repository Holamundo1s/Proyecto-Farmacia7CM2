import { Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AvisoService } from '../../core/aviso.service';
import { CarritoService, LineaCarrito, TASA_IVA } from '../../core/carrito.service';
import { Cliente, Empleado, Lote, Medicamento, Mensaje, Venta } from '../../core/models';
import { Producto, armarProductos, nivelStock, normalizar, textoNivel } from '../../core/inventario';
import { dinero, formatoFecha } from '../../core/formato';
import { Dialogo } from '../../shared/componentes/dialogo';
import { Esqueleto } from '../../shared/componentes/esqueleto';
import { Vacio } from '../../shared/componentes/vacio';

type Pago = 'efectivo' | 'tarjeta';

@Component({
  selector: 'app-punto-venta',
  imports: [FormsModule, RouterLink, Dialogo, Esqueleto, Vacio],
  template: `
    <header class="cabecera">
      <div>
        <h1>Punto de venta</h1>
        <p>Busca el producto y agrégalo con Enter. Las piezas salen solas del lote que caduca antes.</p>
      </div>
    </header>

    <div class="pos">
      <section class="catalogo" aria-labelledby="t-prod">
        <h2 id="t-prod" class="sr-only">Productos</h2>
        <div class="buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
          <input #campo type="search" role="combobox" aria-autocomplete="list" aria-controls="lista-prod"
                 [attr.aria-expanded]="true" [attr.aria-activedescendant]="resultados().length ? 'prod-' + resaltado() : null"
                 aria-label="Buscar producto por nombre, presentación, categoría o código de lote"
                 placeholder="Nombre, presentación, categoría o lote"
                 [ngModel]="busqueda()" (ngModelChange)="buscarTexto($event)" (keydown)="teclas($event)" autocomplete="off" />
          <span class="atajo" aria-hidden="true">Enter agrega</span>
        </div>

        @if (cargando()) {
          <app-esqueleto [filas]="6" [columnas]="4" etiqueta="productos" />
        } @else {
          <ul id="lista-prod" class="productos" role="listbox" aria-label="Resultados">
            @for (p of resultados(); track p.med.idMedicamento; let i = $index) {
              @let enCuenta = carrito.cantidadDe(p.med.idMedicamento);
              @let nivel = nivel_(p.piezas);
              <li [id]="'prod-' + i" role="option" [attr.aria-selected]="i === resaltado()" [class.resaltado]="i === resaltado()"
                  [class.sin-piezas]="p.piezas === 0" (mouseenter)="resaltado.set(i)">
                <div class="prod-nombre">
                  <strong>{{ p.med.nombreProducto }}</strong>
                  <span class="tenue">{{ p.med.presentacion }}, {{ p.med.nombreCategoria }}</span>
                </div>
                <div class="prod-sellos">
                  <span class="sello {{ nivel }}">{{ textoNivel[nivel] }}@if (p.piezas) {: {{ p.piezas }}}</span>
                  @if (p.receta) { <span class="sello receta">Requiere receta</span> }
                </div>
                <div class="prod-cad tenue">
                  @if (p.proximaCaducidad) { Caduca {{ fecha(p.proximaCaducidad) }} } @else { Sin lotes vigentes }
                </div>
                <span class="prod-precio cifra">{{ dinero(p.med.precio) }}</span>
                <button type="button" class="btn chico agregar" tabindex="-1" (click)="agregar(p)"
                        [disabled]="enCuenta >= p.piezas" [attr.aria-label]="'Agregar ' + p.med.nombreProducto">
                  @if (enCuenta) { <span class="ya">{{ enCuenta }}</span> }
                  Agregar
                </button>
              </li>
            } @empty {
              <li class="nada">
                <app-vacio ilustracion="busqueda" [titulo]="'Ningún producto coincide con “' + busqueda() + '”'"
                           texto="Busca por una parte del nombre, la presentación o el código impreso en la caja.">
                  <button class="btn sec" type="button" (click)="buscarTexto('')">Borrar búsqueda</button>
                </app-vacio>
              </li>
            }
          </ul>
        }
      </section>

      <aside id="cuenta" class="cuenta" aria-labelledby="t-cuenta">
        <div class="ticket">
          <div class="ticket-cab">
            <h2 id="t-cuenta">Cuenta</h2>
            @if (!carrito.vacio()) {
              <button type="button" class="btn liso chico rojo" (click)="vaciar()">Vaciar</button>
            }
          </div>

          @if (carrito.vacio()) {
            <p class="vacia">Agrega productos desde la búsqueda. Puedes combinar varios medicamentos en el mismo ticket.</p>
          } @else {
            <ul class="lineas" aria-label="Productos en la cuenta">
              @for (l of carrito.lineas(); track l.producto.med.idMedicamento) {
                @let id = l.producto.med.idMedicamento;
                <li [class.pendiente]="l.producto.receta && !l.recetaPresentada">
                  <div class="linea-txt">
                    <strong>{{ l.producto.med.nombreProducto }}</strong>
                    <span class="tenue">{{ dinero(l.producto.med.precio) }} c/u, máximo {{ l.producto.piezas }}</span>
                  </div>
                  <button type="button" class="quitar" (click)="quitar(l)" [attr.aria-label]="'Quitar ' + l.producto.med.nombreProducto + ' de la cuenta'">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>
                  <div class="cantidad">
                    <button type="button" class="btn sec chico" (click)="cambiar(l, -1)" [disabled]="l.cantidad <= 1" [attr.aria-label]="'Una pieza menos de ' + l.producto.med.nombreProducto">−</button>
                    <input type="number" min="1" [max]="l.producto.piezas" [ngModel]="l.cantidad" (change)="fijar(l, $any($event.target).value)"
                           [attr.aria-label]="'Piezas de ' + l.producto.med.nombreProducto" />
                    <button type="button" class="btn sec chico" (click)="cambiar(l, 1)" [disabled]="l.cantidad >= l.producto.piezas" [attr.aria-label]="'Una pieza más de ' + l.producto.med.nombreProducto">+</button>
                  </div>
                  <span class="importe cifra">{{ dinero(l.producto.med.precio * l.cantidad) }}</span>
                  <p class="salen">
                    @for (r of carrito.reparto(l); track r.lote.idLote) {
                      <span class="de-lote" [title]="'Caduca ' + fecha(r.lote.fechaCaducidad)">{{ r.lote.codigoLote }} <b>×{{ r.cantidad }}</b></span>
                    }
                  </p>
                  @if (l.producto.receta) {
                    <label class="check receta-check">
                      <input type="checkbox" [checked]="l.recetaPresentada" (change)="carrito.marcarReceta(id, $any($event.target).checked)" />
                      El cliente presentó la receta médica
                    </label>
                  }
                </li>
              }
            </ul>
          }

          <dl class="resumen">
            <div><dt>Subtotal ({{ carrito.piezas() }} {{ carrito.piezas() === 1 ? 'pieza' : 'piezas' }})</dt><dd class="cifra">{{ dinero(carrito.subtotal()) }}</dd></div>
            <div><dt>IVA {{ tasaIva }} % (medicamentos)</dt><dd class="cifra">{{ dinero(carrito.iva()) }}</dd></div>
            <div class="total"><dt>Total</dt><dd class="cifra">{{ dinero(carrito.total()) }}</dd></div>
          </dl>

          <fieldset class="pago">
            <legend>Forma de pago</legend>
            <div class="pestanas" role="radiogroup" aria-label="Forma de pago">
              <button type="button" role="radio" [attr.aria-checked]="pago() === 'efectivo'" [attr.aria-pressed]="pago() === 'efectivo'" (click)="pago.set('efectivo')">Efectivo</button>
              <button type="button" role="radio" [attr.aria-checked]="pago() === 'tarjeta'" [attr.aria-pressed]="pago() === 'tarjeta'" (click)="pago.set('tarjeta')">Tarjeta</button>
            </div>
            @if (pago() === 'efectivo') {
              <div class="efectivo">
                <label class="campo">
                  <span>Recibido</span>
                  <input type="number" min="0" step="0.5" inputmode="decimal" placeholder="Importe exacto" [ngModel]="recibido()" (ngModelChange)="recibido.set($event)" />
                </label>
                <p class="cambio" [class.falta]="faltaEfectivo() > 0">
                  @if (faltaEfectivo() > 0) { Faltan <strong class="cifra">{{ dinero(faltaEfectivo()) }}</strong> }
                  @else { Cambio <strong class="cifra">{{ dinero(cambio()) }}</strong> }
                </p>
              </div>
            } @else {
              <p class="tenue nota">Cobra en la terminal y registra la venta al aprobarse el pago.</p>
            }
          </fieldset>

          <label class="campo">
            <span>Cliente (opcional)</span>
            <select [ngModel]="idCliente()" (ngModelChange)="idCliente.set($event)">
              <option [ngValue]="null">Público general</option>
              @for (c of clientes(); track c.idCliente) { <option [ngValue]="c.idCliente">{{ c.nombreCompleto }}</option> }
            </select>
            @if (cliente(); as c) {
              <small>{{ c.correo ? 'El ticket en PDF se enviará a ' + c.correo : 'Sin correo registrado: el ticket sólo se podrá imprimir.' }}</small>
            } @else {
              <small>¿Quiere su ticket por correo? <a routerLink="/clientes">Registra al cliente</a>.</small>
            }
          </label>

          @if (necesitaEmpleado()) {
            <label class="campo">
              <span>Atiende</span>
              <select [ngModel]="idEmpleado()" (ngModelChange)="idEmpleado.set($event)">
                <option [ngValue]="null">Elige quién atiende</option>
                @for (e of empleados(); track e.idEmpleado) { <option [ngValue]="e.idEmpleado">{{ e.nombre }} {{ e.apellidos }}</option> }
              </select>
              <small>Tu usuario no está vinculado a un empleado.</small>
            </label>
          }

          @if (bloqueo(); as motivo) { <p class="bloqueo" role="status">{{ motivo }}</p> }
          <button type="button" class="btn grande cobrar" (click)="cobrar()" [disabled]="!!bloqueo() || cobrando()" [attr.aria-busy]="cobrando()">
            {{ cobrando() ? 'Registrando venta' : 'Cobrar ' + dinero(carrito.total()) }}
          </button>
          @if (!necesitaEmpleado()) { <p class="tenue atiende">Atiende {{ auth.usuario()?.nombreEmpleado }}</p> }
        </div>
      </aside>
    </div>

    @if (!carrito.vacio()) {
      <a class="barra-cuenta" href="#cuenta">
        <span>{{ carrito.piezas() }} {{ carrito.piezas() === 1 ? 'pieza' : 'piezas' }} en la cuenta</span>
        <strong class="cifra">{{ dinero(carrito.total()) }}</strong>
      </a>
    }

    <app-dialogo #dlgListo [titulo]="venta() ? 'Venta ' + venta()!.idVenta + ' registrada' : ''" textoCancelar="Regresar"
                 [ocupado]="enviando()" (cerrado)="terminar()">
      @if (venta(); as v) {
        <div class="listo">
          <p class="cobrado cifra">{{ dinero(v.totalVenta) }}</p>
          @if (cambioFinal() > 0) { <p class="cambio-final">Entrega <strong class="cifra">{{ dinero(cambioFinal()) }}</strong> de cambio.</p> }
          <p>{{ v.partidas.length }} {{ v.partidas.length === 1 ? 'partida' : 'partidas' }} para {{ v.nombreCliente || 'público general' }}, pagado con {{ pagoFinal() }}.
            @if (correoVenta()) { El ticket en PDF va en camino a {{ correoVenta() }}. }
          </p>
        </div>
      }
      <div pie>
        @if (venta(); as v) {
          @if (correoVenta()) {
            <button class="btn sec" type="button" (click)="reenviar(v)" [disabled]="enviando()" [attr.aria-busy]="enviando()">Reenviar ticket</button>
          }
          <button class="btn sec" type="button" (click)="verTicket(v)">Ver ticket PDF</button>
          <button class="btn" type="button" (click)="dlgListo.cerrar()">Nueva venta</button>
        }
      </div>
    </app-dialogo>
  `,
  styles: `
    .pos { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 1.5rem; align-items: start; }

    .buscar { position: relative; margin-bottom: 1rem; }
    .buscar svg { position: absolute; left: 1rem; top: 50%; width: 1.25rem; height: 1.25rem; margin-top: -0.625rem; fill: none; stroke: var(--tinta-2); stroke-width: 2; stroke-linecap: round; }
    .buscar input { min-height: 3.25rem; padding-left: 2.9rem; padding-right: 7.5rem; font-size: var(--t-s); border-radius: 12px; box-shadow: var(--sombra-1); }
    .atajo { position: absolute; right: 0.9rem; top: 50%; transform: translateY(-50%); font-size: 0.8rem; color: var(--tinta-2); background: var(--neutro-claro); padding: 0.15rem 0.5rem; border-radius: 6px; pointer-events: none; }

    .productos { list-style: none; margin: 0; padding: 0; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel); box-shadow: var(--sombra-1); overflow: hidden; }
    .productos > li:not(.nada) {
      display: grid; grid-template-columns: minmax(0, 1fr) auto auto; grid-template-areas: 'nom precio btn' 'sellos cad btn';
      gap: 0.35rem 1rem; align-items: center; padding: 0.8rem 1rem; border-bottom: 1px solid var(--linea-suave);
      cursor: default; transition: background var(--rapido);
    }
    .productos > li:last-child { border-bottom: 0; }
    .productos > li.resaltado { background: #f1f7f5; box-shadow: inset 3px 0 0 var(--primario); }
    .productos > li.sin-piezas { color: var(--tinta-2); }
    .prod-nombre { grid-area: nom; display: grid; min-width: 0; }
    .prod-nombre span { font-size: var(--t-xs); }
    .prod-sellos { grid-area: sellos; display: flex; flex-wrap: wrap; gap: 0.35rem; }
    .prod-cad { grid-area: cad; font-size: var(--t-xs); text-align: right; white-space: nowrap; }
    .prod-precio { grid-area: precio; font: 700 var(--t-m) var(--f-titulo); text-align: right; }
    .agregar { grid-area: btn; position: relative; }
    .ya { position: absolute; top: -0.55rem; right: -0.45rem; min-width: 1.35rem; padding: 0 0.3rem; border-radius: 999px; background: var(--modo-mostrador); color: #fff; font-size: 0.75rem; line-height: 1.35rem; animation: late 280ms cubic-bezier(0.3, 1.6, 0.5, 1); }
    @keyframes late { from { transform: scale(0.4); } }
    .nada { padding: 0.5rem; }

    .cuenta { position: sticky; top: calc(68px + 1rem); max-height: calc(100dvh - 68px - 2rem); overflow-y: auto; border-radius: var(--r-panel); }
    .ticket { display: grid; gap: 1rem; background: var(--superficie); border: 1px solid var(--linea); border-radius: var(--r-panel); padding: 1.1rem 1.15rem 1.2rem; box-shadow: var(--sombra-2); border-top: 6px solid var(--modo-mostrador); }
    .ticket-cab { display: flex; justify-content: space-between; align-items: center; }
    .vacia { color: var(--tinta-2); padding: 1.25rem 0.9rem; border: 1.5px dashed var(--linea); border-radius: var(--r-control); text-align: center; font-size: var(--t-xs); }
    .lineas { list-style: none; margin: 0; padding: 0; display: grid; }
    .lineas li {
      display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'txt x' 'cant imp' 'salen salen' 'rx rx';
      gap: 0.35rem 0.6rem; padding: 0.7rem 0; border-bottom: 1px dashed var(--linea); animation: entra 220ms ease-out;
    }
    @keyframes entra { from { opacity: 0; transform: translateX(12px); } }
    .lineas li.pendiente { background: linear-gradient(90deg, var(--receta-claro), transparent 70%); margin: 0 -0.5rem; padding-inline: 0.5rem; border-radius: 8px; }
    .linea-txt { grid-area: txt; display: grid; min-width: 0; }
    .linea-txt span { font-size: 0.8rem; }
    .quitar { grid-area: x; width: 2rem; height: 2rem; display: grid; place-items: center; border: 0; background: transparent; color: var(--tinta-2); border-radius: 8px; cursor: pointer; }
    .quitar:hover { background: var(--peligro-claro); color: var(--peligro); }
    .quitar svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
    .cantidad { grid-area: cant; display: flex; gap: 0.3rem; align-items: center; }
    .cantidad input { width: 3.75rem; min-height: 2.25rem; text-align: center; padding: 0.2rem; font-weight: 600; }
    .cantidad .btn { width: 2.25rem; padding: 0; font-size: 1.15rem; }
    .importe { grid-area: imp; align-self: center; font-weight: 700; font-size: 1.05rem; }
    .salen { grid-area: salen; display: flex; flex-wrap: wrap; gap: 0.3rem; }
    .de-lote { font-size: 0.75rem; font-weight: 600; color: var(--primario-hondo); background: var(--primario-claro); border: 1px dashed #9fcfc5; padding: 0.05rem 0.45rem; border-radius: 6px; white-space: nowrap; }
    .receta-check { grid-area: rx; color: var(--receta); }
    .receta-check input { accent-color: var(--receta); }

    .resumen { display: grid; gap: 0.3rem; margin: 0; }
    .resumen div { display: flex; justify-content: space-between; gap: 1rem; font-size: var(--t-xs); color: var(--tinta-2); }
    .resumen dd { margin: 0; color: var(--tinta); }
    .resumen .total { border-top: 2px solid var(--tinta); padding-top: 0.55rem; margin-top: 0.3rem; align-items: baseline; color: var(--tinta); }
    .resumen .total dt { font: 700 var(--t-m) var(--f-titulo); }
    .resumen .total dd { font: 800 var(--t-xl) var(--f-titulo); letter-spacing: -0.02em; }

    .pago { border: 0; padding: 0; margin: 0; display: grid; gap: 0.6rem; }
    .pago legend { font-weight: 600; font-size: var(--t-xs); margin-bottom: 0.4rem; }
    .pago .pestanas { width: 100%; }
    .pago .pestanas button { flex: 1; }
    .efectivo { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; align-items: end; }
    .cambio { font-size: var(--t-xs); padding-bottom: 0.65rem; color: var(--tinta-2); }
    .cambio strong { display: block; font-size: var(--t-m); color: var(--primario-hondo); }
    .cambio.falta strong { color: var(--peligro); }
    .nota { font-size: var(--t-xs); }
    .bloqueo { font-size: var(--t-xs); color: var(--receta); font-weight: 600; margin-bottom: -0.4rem; }
    .cobrar { width: 100%; background: var(--modo-mostrador); border-color: var(--modo-mostrador); }
    .cobrar:hover { background: #172e6e; border-color: #172e6e; }
    .atiende { font-size: var(--t-xs); text-align: center; margin-top: -0.5rem; }

    .listo { display: grid; gap: 0.4rem; }
    .cobrado { font: 800 var(--t-xxl) var(--f-titulo); color: var(--primario); letter-spacing: -0.02em; }
    .cambio-final { font-size: var(--t-m); }

    .barra-cuenta { display: none; }

    @media (max-width: 1080px) {
      .pos { grid-template-columns: 1fr; }
      .cuenta { position: static; max-height: none; }
      .barra-cuenta {
        display: flex; justify-content: space-between; align-items: center; gap: 1rem;
        position: sticky; bottom: 0.75rem; margin-top: 1rem; z-index: 20; padding: 0.85rem 1.1rem;
        border-radius: var(--r-panel); background: var(--modo-mostrador); color: #fff; text-decoration: none; box-shadow: var(--sombra-flotante);
      }
    }
    @media (max-width: 560px) {
      .productos > li:not(.nada) { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'nom precio' 'sellos sellos' 'cad btn'; }
      .prod-cad { text-align: left; }
      .atajo { display: none; }
      .buscar input { padding-right: 1rem; }
    }
  `,
})
export class PuntoVenta {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  protected readonly carrito = inject(CarritoService);
  protected readonly dinero = dinero;
  protected readonly fecha = formatoFecha;
  protected readonly textoNivel = textoNivel;
  protected readonly nivel_ = nivelStock;
  protected readonly tasaIva = TASA_IVA * 100;
  private readonly dlgListo = viewChild.required<Dialogo>('dlgListo');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');

  /** ?buscar= que manda el buscador de la barra superior. */
  readonly buscar = input<string>();

  protected readonly cargando = signal(true);
  protected readonly cobrando = signal(false);
  protected readonly enviando = signal(false);
  protected readonly busqueda = signal('');
  protected readonly resaltado = signal(0);
  private readonly productos = signal<Producto[]>([]);
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly empleados = signal<Empleado[]>([]);
  protected readonly idCliente = signal<number | null>(null);
  protected readonly idEmpleado = signal<number | null>(this.auth.usuario()?.idEmpleado ?? null);
  protected readonly pago = signal<Pago>('efectivo');
  protected readonly recibido = signal<number | null>(null);
  protected readonly venta = signal<Venta | null>(null);
  protected readonly correoVenta = signal<string | null>(null);
  protected readonly cambioFinal = signal(0);
  protected readonly pagoFinal = signal('efectivo');

  protected readonly necesitaEmpleado = computed(() => !this.auth.usuario()?.idEmpleado);
  protected readonly cliente = computed(() => this.clientes().find(c => c.idCliente === this.idCliente()) ?? null);
  protected readonly faltaEfectivo = computed(() => {
    const r = this.recibido();
    return r == null || String(r) === '' ? 0 : Math.max(0, this.carrito.total() - Number(r));
  });
  protected readonly cambio = computed(() => {
    const r = this.recibido();
    return r == null || String(r) === '' ? 0 : Math.max(0, Number(r) - this.carrito.total());
  });

  /** Primer motivo por el que todavía no se puede cobrar, o null. */
  protected readonly bloqueo = computed<string | null>(() => {
    if (this.carrito.vacio()) return 'Agrega al menos un producto.';
    const rx = this.carrito.recetasPendientes();
    if (rx.length) return `Confirma la receta de ${rx.map(l => l.producto.med.nombreProducto).join(', ')}.`;
    if (this.idEmpleado() == null) return 'Elige quién atiende.';
    if (this.pago() === 'efectivo' && this.faltaEfectivo() > 0) return 'El efectivo recibido no cubre el total.';
    return null;
  });

  /** Productos que coinciden con la búsqueda; sin búsqueda, los que tienen piezas primero. */
  protected readonly resultados = computed(() => {
    const q = normalizar(this.busqueda());
    const lista = this.productos().filter(p => !q || normalizar(
      `${p.med.nombreProducto} ${p.med.presentacion} ${p.med.nombreCategoria} ${p.lotes.map(l => l.codigoLote).join(' ')}`,
    ).includes(q));
    return lista.sort((a, b) => Number(b.piezas > 0) - Number(a.piezas > 0) || a.med.nombreProducto.localeCompare(b.med.nombreProducto));
  });

  constructor() {
    this.cargar();
    effect(() => {
      const q = this.buscar();
      if (q) untracked(() => this.buscarTexto(q));
    });
  }

  private cargar(): void {
    forkJoin({
      lotes: this.api.get<Lote[]>('/api/lotes'),
      meds: this.api.get<Medicamento[]>('/api/medicamentos'),
      clientes: this.api.get<Cliente[]>('/api/clientes'),
      empleados: this.necesitaEmpleado() ? this.api.get<Empleado[]>('/api/empleados', { soloActivos: true }) : of([] as Empleado[]),
    }).subscribe({
      next: r => {
        const productos = armarProductos(r.meds, r.lotes);
        this.productos.set(productos);
        this.carrito.refrescar(productos).forEach(m => this.avisos.error(m));
        this.clientes.set([...r.clientes].sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto)));
        this.empleados.set(r.empleados);
        this.cargando.set(false);
        setTimeout(() => this.campo()?.nativeElement.focus());
      },
      error: e => { this.cargando.set(false); this.avisos.error(e); },
    });
  }

  protected buscarTexto(q: string): void {
    this.busqueda.set(q);
    this.resaltado.set(0);
  }

  protected teclas(e: KeyboardEvent): void {
    const n = this.resultados().length;
    if (!n) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.resaltado.update(i => (i + 1) % n); this.mostrarResaltado(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); this.resaltado.update(i => (i - 1 + n) % n); this.mostrarResaltado(); }
    if (e.key === 'Enter') {
      e.preventDefault();
      const p = this.resultados()[this.resaltado()];
      if (p && this.agregar(p)) this.buscarTexto('');
    }
  }

  private mostrarResaltado(): void {
    setTimeout(() => document.getElementById('prod-' + this.resaltado())?.scrollIntoView({ block: 'nearest' }));
  }

  protected agregar(p: Producto): boolean {
    const r = this.carrito.agregar(p);
    if (!r.ok) { this.avisos.error(r.motivo); return false; }
    this.avisos.ok(r.cantidad === 1
      ? `${p.med.nombreProducto} agregado a la cuenta.${p.receta ? ' Requiere receta.' : ''}`
      : `${p.med.nombreProducto}: ${r.cantidad} piezas en la cuenta.`, 2200);
    this.campo()?.nativeElement.focus();
    return true;
  }

  protected cambiar(l: LineaCarrito, delta: number): void {
    this.fijar(l, l.cantidad + delta);
  }

  protected fijar(l: LineaCarrito, valor: number | string): void {
    const pedido = Math.floor(Number(valor));
    const quedo = this.carrito.fijar(l.producto.med.idMedicamento, pedido);
    if (pedido > quedo) this.avisos.error(`Sólo hay ${l.producto.piezas} piezas de ${l.producto.med.nombreProducto}.`);
  }

  protected quitar(l: LineaCarrito): void {
    this.carrito.quitar(l.producto.med.idMedicamento);
    this.avisos.ok(`${l.producto.med.nombreProducto} salió de la cuenta.`, 2200);
  }

  protected vaciar(): void {
    this.carrito.vaciar();
    this.recibido.set(null);
    this.avisos.ok('Cuenta vacía.', 2200);
  }

  protected cobrar(): void {
    if (this.bloqueo() || this.cobrando()) return;
    this.cobrando.set(true);
    const cuerpo = { idCliente: this.idCliente(), idEmpleado: this.idEmpleado(), partidas: this.carrito.partidas() };
    this.api.post<Venta>('/api/ventas', cuerpo).subscribe({
      next: v => {
        this.cobrando.set(false);
        this.correoVenta.set(this.cliente()?.correo ?? null);
        this.cambioFinal.set(this.pago() === 'efectivo' ? this.cambio() : 0);
        this.pagoFinal.set(this.pago());
        this.venta.set(v);
        this.carrito.vaciar();
        this.idCliente.set(null);
        this.recibido.set(null);
        this.avisos.ok(`Venta ${v.idVenta} registrada por ${dinero(v.totalVenta)}.`);
        this.dlgListo().abrir();
        this.cargar();
      },
      error: e => { this.cobrando.set(false); this.avisos.error(e); this.cargar(); },
    });
  }

  protected terminar(): void {
    this.venta.set(null);
    this.campo()?.nativeElement.focus();
  }

  protected verTicket(v: Venta): void {
    this.api.verPdf(`/api/ventas/${v.idVenta}/pdf`).catch(e => this.avisos.error(e));
  }

  protected reenviar(v: Venta): void {
    this.enviando.set(true);
    this.api.post<Mensaje>(`/api/ventas/${v.idVenta}/ticket`, {}).subscribe({
      next: m => { this.enviando.set(false); this.avisos.ok(m.mensaje); },
      error: e => { this.enviando.set(false); this.avisos.error(e); },
    });
  }
}
