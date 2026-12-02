package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoriaRequest(
        @NotBlank(message = "El nombre de la categoría es obligatorio")
        @Size(max = 80, message = "El nombre admite hasta 80 caracteres")
        @Schema(example = "Analgésicos")
        String nombreCategoria,
        @Size(max = 255, message = "La descripción admite hasta 255 caracteres")
        @Schema(example = "Medicamentos para el alivio del dolor")
        String descripcion) {
}
