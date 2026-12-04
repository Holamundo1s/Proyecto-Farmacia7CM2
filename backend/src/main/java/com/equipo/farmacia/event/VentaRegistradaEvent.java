package com.equipo.farmacia.event;

import com.equipo.farmacia.dto.VentaResponse;

/** Se publica al registrar una venta; el ticket se envía por correo después del commit. */
public record VentaRegistradaEvent(VentaResponse venta, String correoCliente) {
}
