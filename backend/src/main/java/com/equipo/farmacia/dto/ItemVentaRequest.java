package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ItemVentaRequest(
        @NotNull(message = "El lote es obligatorio")
        @Positive(message = "El id de lote debe ser positivo")
        @Schema(example = "1")
        Integer idLote,
        @NotNull(message = "La cantidad es obligatoria")
        @Positive(message = "La cantidad debe ser mayor que cero")
        @Schema(example = "2")
        Integer cantidad) {
}
