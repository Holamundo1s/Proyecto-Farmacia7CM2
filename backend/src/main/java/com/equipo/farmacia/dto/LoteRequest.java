package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record LoteRequest(
        @NotBlank(message = "El código de lote es obligatorio")
        @Size(max = 50, message = "El código admite hasta 50 caracteres")
        @Schema(example = "LOTE-NAP-001")
        String codigoLote,
        @NotNull(message = "El medicamento es obligatorio")
        @Positive(message = "El id de medicamento debe ser positivo")
        @Schema(example = "1")
        Integer idMedicamento,
        @NotNull(message = "El proveedor es obligatorio")
        @Positive(message = "El id de proveedor debe ser positivo")
        @Schema(example = "1")
        Integer idProveedor,
        @NotNull(message = "El stock es obligatorio")
        @PositiveOrZero(message = "El stock no puede ser negativo")
        @Schema(example = "50")
        Integer stockActual,
        @Schema(description = "Si se omite se usa la fecha actual", example = "2026-12-01", nullable = true)
        LocalDate fechaIngreso,
        @NotNull(message = "La fecha de caducidad es obligatoria")
        @Schema(example = "2027-12-01")
        LocalDate fechaCaducidad) {
}
