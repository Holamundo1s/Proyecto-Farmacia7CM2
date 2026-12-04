package com.equipo.farmacia.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record VentaResponse(Integer idVenta, LocalDateTime fechaHora, BigDecimal totalVenta,
                            Integer idCliente, String nombreCliente, Integer idEmpleado, String nombreEmpleado,
                            List<DetalleVentaResponse> partidas) {
}
