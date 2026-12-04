package com.equipo.farmacia.dto;

import java.math.BigDecimal;

public record DetalleVentaResponse(Integer idDetalle, Integer idVenta, Integer idLote, String codigoLote,
                                   String nombreProducto, Integer cantidad, BigDecimal precioUnitario,
                                   BigDecimal subtotal) {
}
