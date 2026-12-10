import { dinero, formatoFecha } from '../../core/formato';
import { Lote } from '../../core/models';
import { lotesFefo, nivelStock, requiereReceta, textoNivel } from '../../core/inventario';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Fila = Record<string, any>;

export interface Opcion { valor: string | number; texto: string; }

export interface Campo {
  clave: string;
  etiqueta: string;
  tipo: 'texto' | 'correo' | 'numero' | 'dinero' | 'area' | 'select' | 'clave' | 'check';
  requerido?: boolean;
  /** Obligatorio sólo al crear (por ejemplo la contraseña). */
  requeridoAlCrear?: boolean;
  ayuda?: string;
  patron?: string;
  mayusculas?: boolean;
  max?: number;
  autocompletar?: string;
  opciones?: Opcion[];
  /** Opciones que se piden a la API al abrir la página. */
  origen?: { ruta: string; valor: string; texto: (x: Fila) => string };
  /** Valor inicial al crear un registro nuevo. */
  inicial?: unknown;
}

export interface Columna {
  titulo: string;
  valor: (x: Fila) => string;
  num?: boolean;
  sello?: (x: Fila) => { clase: string; texto: string };
  /** Segundo sello opcional en la misma celda (por ejemplo "Requiere receta"). */
  sello2?: (x: Fila) => { clase: string; texto: string } | null;
  /** Columna que sólo ve el administrador. */
  soloAdmin?: boolean;
}

export interface ConfigCatalogo {
  titulo: string;
  singular: string;
  /** Artículo para el singular: "el" o "la". */
  genero: 'el' | 'la';
  descripcion: string;
  ruta: string;
  id: string;
  /** Quién puede crear y editar; borrar siempre es sólo del administrador. */
  escritura: 'admin' | 'todos';
  columnas: Columna[];
  campos: Campo[];
  textoBusqueda: (x: Fila) => string;
  nombre: (x: Fila) => string;
  /** Textos para el empleado cuando la página es sólo de consulta. */
  tituloEmpleado?: string;
  descripcionEmpleado?: string;
  /** Datos extra que se cruzan con cada fila (por ejemplo, existencias desde los lotes). */
  complemento?: { ruta: string; aplicar: (filas: Fila[], extra: any[]) => Fila[] };
}

const RFC_PERSONA = '^[A-ZÑ&]{3,4}\\d{6}[A-Z0-9]{3}$';

export const CATALOGOS: Record<string, ConfigCatalogo> = {
  categorias: {
    titulo: 'Categorías', singular: 'categoría', genero: 'la', ruta: '/api/categorias', id: 'idCategoria', escritura: 'admin',
    descripcion: 'Agrupan los medicamentos para ordenar el inventario y los reportes.',
    columnas: [
      { titulo: 'Nombre', valor: x => x['nombreCategoria'] },
      { titulo: 'Descripción', valor: x => x['descripcion'] ?? '' },
    ],
    campos: [
      { clave: 'nombreCategoria', etiqueta: 'Nombre', tipo: 'texto', requerido: true, max: 100 },
      { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'area', max: 255 },
    ],
    textoBusqueda: x => `${x['nombreCategoria']} ${x['descripcion'] ?? ''}`,
    nombre: x => x['nombreCategoria'],
  },

  proveedores: {
    titulo: 'Proveedores', singular: 'proveedor', genero: 'el', ruta: '/api/proveedores', id: 'idProveedor', escritura: 'admin',
    descripcion: 'Empresas que surten los lotes. Cada lote registra de qué proveedor llegó.',
    columnas: [
      { titulo: 'Empresa', valor: x => x['nombreEmpresa'] },
      { titulo: 'Teléfono', valor: x => x['telefono'] ?? '' },
      { titulo: 'Correo', valor: x => x['correo'] ?? '' },
    ],
    campos: [
      { clave: 'nombreEmpresa', etiqueta: 'Nombre de la empresa', tipo: 'texto', requerido: true, max: 150 },
      { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'texto', max: 15, autocompletar: 'tel' },
      { clave: 'correo', etiqueta: 'Correo', tipo: 'correo', max: 100 },
    ],
    textoBusqueda: x => `${x['nombreEmpresa']} ${x['telefono'] ?? ''} ${x['correo'] ?? ''}`,
    nombre: x => x['nombreEmpresa'],
  },

  medicamentos: {
    titulo: 'Medicamentos', singular: 'medicamento', genero: 'el', ruta: '/api/medicamentos', id: 'idMedicamento', escritura: 'admin',
    descripcion: 'El catálogo de productos con su precio de venta. Las piezas se registran por lote.',
    tituloEmpleado: 'Existencias y precios',
    descripcionEmpleado: 'Lo que hay para vender: precio al público, piezas vigentes, próxima caducidad y si pide receta.',
    complemento: {
      ruta: '/api/lotes',
      aplicar: (filas, lotes: Lote[]) => filas.map(m => {
        const fefo = lotesFefo(lotes, m['idMedicamento']);
        return { ...m, piezas: fefo.reduce((s, l) => s + l.stockActual, 0), caduca: fefo[0]?.fechaCaducidad ?? null, receta: requiereReceta(m['nombreCategoria']) };
      }),
    },
    columnas: [
      { titulo: 'Producto', valor: x => x['nombreProducto'] },
      { titulo: 'Presentación', valor: x => x['presentacion'] },
      { titulo: 'Categoría', valor: x => x['nombreCategoria'], sello2: x => (x['receta'] ? { clase: 'receta', texto: 'Requiere receta' } : null) },
      { titulo: 'Precio al público', valor: x => dinero(x['precio']), num: true },
      { titulo: 'Existencia', valor: x => String(x['piezas'] ?? 0),
        sello: x => { const n = nivelStock(x['piezas'] ?? 0); return { clase: n, texto: n === 'agotado' ? textoNivel[n] : `${x['piezas']} pzas, ${n === 'bajo' ? 'stock bajo' : 'disponible'}` }; } },
      { titulo: 'Próxima caducidad', valor: x => (x['caduca'] ? formatoFecha(x['caduca']) : 'Sin lotes vigentes') },
    ],
    campos: [
      { clave: 'nombreProducto', etiqueta: 'Nombre del producto', tipo: 'texto', requerido: true, max: 150 },
      { clave: 'presentacion', etiqueta: 'Presentación', tipo: 'texto', requerido: true, max: 100, ayuda: 'Por ejemplo: Caja con 30 tabletas' },
      { clave: 'precio', etiqueta: 'Precio de venta (MXN)', tipo: 'dinero', requerido: true },
      { clave: 'idCategoria', etiqueta: 'Categoría', tipo: 'select', requerido: true,
        origen: { ruta: '/api/categorias', valor: 'idCategoria', texto: x => x['nombreCategoria'] } },
    ],
    textoBusqueda: x => `${x['nombreProducto']} ${x['presentacion']} ${x['nombreCategoria']} ${x['receta'] ? 'receta' : ''}`,
    nombre: x => x['nombreProducto'],
  },

  clientes: {
    titulo: 'Clientes', singular: 'cliente', genero: 'el', ruta: '/api/clientes', id: 'idCliente', escritura: 'todos',
    descripcion: 'Si el cliente tiene correo, recibe su ticket en PDF al terminar cada compra.',
    columnas: [
      { titulo: 'Nombre', valor: x => x['nombreCompleto'] },
      { titulo: 'RFC', valor: x => x['rfc'] ?? '' },
      { titulo: 'Correo', valor: x => x['correo'] ?? '' },
    ],
    campos: [
      { clave: 'nombreCompleto', etiqueta: 'Nombre completo', tipo: 'texto', requerido: true, max: 150, autocompletar: 'name' },
      { clave: 'rfc', etiqueta: 'RFC', tipo: 'texto', mayusculas: true, patron: RFC_PERSONA, ayuda: 'Opcional. 12 o 13 caracteres, por ejemplo FOOD950304AB1' },
      { clave: 'correo', etiqueta: 'Correo', tipo: 'correo', max: 100, ayuda: 'Opcional. Aquí llega el ticket de compra.' },
    ],
    textoBusqueda: x => `${x['nombreCompleto']} ${x['rfc'] ?? ''} ${x['correo'] ?? ''}`,
    nombre: x => x['nombreCompleto'],
  },

  usuarios: {
    titulo: 'Usuarios y accesos', singular: 'usuario', genero: 'el', ruta: '/api/usuarios', id: 'idUsuario', escritura: 'admin',
    descripcion: 'Cuentas para entrar al sistema. El administrador ve todo; el empleado vende y consulta.',
    columnas: [
      { titulo: 'Usuario', valor: x => x['username'] },
      { titulo: 'Rol', valor: x => x['rol'], sello: x => ({ clase: x['rol'], texto: x['rol'] === 'ADMIN' ? 'Administrador' : 'Empleado' }) },
      { titulo: 'Empleado', valor: x => x['nombreEmpleado'] ?? 'Sin vincular' },
      { titulo: 'Estado', valor: x => (x['activo'] ? 'Activo' : 'Inactivo'), sello: x => ({ clase: x['activo'] ? 'ok' : 'no', texto: x['activo'] ? 'Activo' : 'Sin acceso' }) },
      { titulo: 'Alta', valor: x => formatoFecha(x['fechaCreacion']) },
    ],
    campos: [
      { clave: 'username', etiqueta: 'Usuario', tipo: 'texto', requerido: true, max: 50, patron: '^[a-zA-Z0-9._-]{3,50}$', autocompletar: 'off',
        ayuda: 'Letras, números, punto o guion. Mínimo 3 caracteres.' },
      { clave: 'password', etiqueta: 'Contraseña', tipo: 'clave', requeridoAlCrear: true, max: 72, autocompletar: 'new-password',
        ayuda: 'Mínimo 8 caracteres con letras y números. Al editar, déjala vacía para conservar la actual.' },
      { clave: 'rol', etiqueta: 'Rol', tipo: 'select', requerido: true, inicial: 'EMPLEADO',
        opciones: [{ valor: 'EMPLEADO', texto: 'Empleado: vende y consulta' }, { valor: 'ADMIN', texto: 'Administrador: acceso completo' }] },
      { clave: 'idEmpleado', etiqueta: 'Empleado vinculado', tipo: 'select', ayuda: 'Se usa para registrar quién atendió cada venta.',
        origen: { ruta: '/api/empleados?soloActivos=true', valor: 'idEmpleado', texto: x => `${x['nombre']} ${x['apellidos']} (${x['puesto']})` } },
      { clave: 'activo', etiqueta: 'Puede entrar al sistema', tipo: 'check', inicial: true },
    ],
    textoBusqueda: x => `${x['username']} ${x['nombreEmpleado'] ?? ''} ${x['rol']}`,
    nombre: x => x['username'],
  },
};
