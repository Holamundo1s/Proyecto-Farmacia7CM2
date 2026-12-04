package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record MedicamentoRequest(
        @NotBlank(message = "El nombre del producto es obligatorio")
        @Size(max = 150, message = "El nombre admite hasta 150 caracteres")
        @Schema(example = "Naproxeno 250mg")
        String nombreProducto,
        @NotBlank(message = "La presentación es obligatoria")
        @Size(max = 100, message = "La presentación admite hasta 100 caracteres")
        @Schema(example = "Caja con 30 tabletas")
        String presentacion,
        @NotNull(message = "El precio es obligatorio")
        @DecimalMin(value = "0.01", message = "El precio debe ser mayor que cero")
        @Digits(integer = 8, fraction = 2, message = "El precio admite 8 enteros y 2 decimales")
        @Schema(example = "58.50")
        BigDecimal precio,
        @NotNull(message = "La categoría es obligatoria")
        @Positive(message = "El id de categoría debe ser positivo")
        @Schema(example = "1")
        Integer idCategoria) {
}
