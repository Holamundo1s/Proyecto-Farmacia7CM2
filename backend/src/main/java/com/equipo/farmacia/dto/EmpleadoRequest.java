package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record EmpleadoRequest(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 80, message = "El nombre admite hasta 80 caracteres")
        @Schema(example = "Andrea")
        String nombre,
        @NotBlank(message = "Los apellidos son obligatorios")
        @Size(max = 80, message = "Los apellidos admiten hasta 80 caracteres")
        @Schema(example = "Castro Méndez")
        String apellidos,
        @NotBlank(message = "El puesto es obligatorio")
        @Size(max = 50, message = "El puesto admite hasta 50 caracteres")
        @Schema(example = "Cajera")
        String puesto,
        @NotBlank(message = "El RFC es obligatorio")
        @Pattern(regexp = "^[A-ZÑ&]{4}\\d{6}[A-Z0-9]{3}$",
                message = "El RFC de persona física debe tener 13 caracteres con el formato del SAT")
        @Schema(example = "CAMA990101QR5")
        String rfc,
        @Pattern(regexp = "^$|^\\d{10,15}$", message = "El teléfono debe tener entre 10 y 15 dígitos")
        @Schema(example = "5511112222", nullable = true)
        String telefono) {
}
