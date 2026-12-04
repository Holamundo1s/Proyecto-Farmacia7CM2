package com.equipo.farmacia.dto;

import java.time.LocalDate;

public record LoteResponse(Integer idLote, String codigoLote, Integer idMedicamento, String nombreProducto,
                           Integer idProveedor, String nombreEmpresa, Integer stockActual,
                           LocalDate fechaIngreso, LocalDate fechaCaducidad, String estado) {
}
