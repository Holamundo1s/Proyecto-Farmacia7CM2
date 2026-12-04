package com.equipo.farmacia.dto;

import java.math.BigDecimal;

public record MedicamentoResponse(Integer idMedicamento, String nombreProducto, String presentacion,
                                  BigDecimal precio, Integer idCategoria, String nombreCategoria) {
}
