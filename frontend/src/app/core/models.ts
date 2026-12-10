export type Rol = 'ADMIN' | 'EMPLEADO';

export interface Usuario {
  idUsuario: number;
  username: string;
  rol: Rol;
  idEmpleado: number | null;
  nombreEmpleado: string | null;
  activo: boolean;
  fechaCreacion: string;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  expiraEn: string;
  usuario: Usuario;
}

export interface Categoria { idCategoria: number; nombreCategoria: string; descripcion: string | null; }
export interface Proveedor { idProveedor: number; nombreEmpresa: string; telefono: string | null; correo: string | null; }
export interface Medicamento {
  idMedicamento: number; nombreProducto: string; presentacion: string; precio: number;
  idCategoria: number; nombreCategoria: string;
}
export type EstadoLote = 'VIGENTE' | 'POR_CADUCAR' | 'VENCIDO' | 'AGOTADO';
export interface Lote {
  idLote: number; codigoLote: string; idMedicamento: number; nombreProducto: string;
  idProveedor: number; nombreEmpresa: string; stockActual: number;
  fechaIngreso: string; fechaCaducidad: string; estado: EstadoLote;
}
export interface Cliente { idCliente: number; nombreCompleto: string; rfc: string | null; correo: string | null; }
export interface Empleado {
  idEmpleado: number; nombre: string; apellidos: string; puesto: string; rfc: string;
  telefono: string | null; activo: boolean;
}
export interface DetalleVenta {
  idDetalle: number; idVenta: number; idLote: number; codigoLote: string; nombreProducto: string;
  cantidad: number; precioUnitario: number; subtotal: number;
}
export interface Venta {
  idVenta: number; fechaHora: string; totalVenta: number; idCliente: number | null; nombreCliente: string | null;
  idEmpleado: number; nombreEmpleado: string; partidas: DetalleVenta[];
}
export interface Archivo {
  idArchivo: number; nombreOriginal: string; tipoContenido: string; tamanoBytes: number; sha256: string;
  fechaSubida: string; idMedicamento: number | null; urlDescarga: string;
}
export interface Resumen {
  ventasHoy: number; ingresoHoy: number; ventasMes: number; ingresoMes: number;
  lotesPorCaducar: number; lotesVencidos: number; lotesAgotados: number; medicamentos: number; clientes: number;
}
export interface ApiError { codigo: number; mensaje: string; timestamp: string; ruta: string; }
export interface Mensaje { mensaje: string; timestamp: string; }
