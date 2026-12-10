package com.equipo.farmacia.dto;

import java.math.BigDecimal;

/** Indicadores del panel principal. */
public record ResumenResponse(long ventasHoy, BigDecimal ingresoHoy, long ventasMes, BigDecimal ingresoMes,
                              long lotesPorCaducar, long lotesVencidos, long lotesAgotados,
                              long medicamentos, long clientes) {
}
