package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ClienteRequest(
        @NotBlank(message = "El nombre completo es obligatorio")
        @Size(max = 150, message = "El nombre admite hasta 150 caracteres")
        @Schema(example = "Diana Flores Ortiz")
        String nombreCompleto,
        @Pattern(regexp = "^$|^[A-ZÑ&]{3,4}\\d{6}[A-Z0-9]{3}$",
                message = "El RFC debe tener 12 o 13 caracteres con el formato del SAT")
        @Schema(example = "FOOD950304AB1", nullable = true)
        String rfc,
        @Email(message = "El correo no tiene un formato válido")
        @Size(max = 100, message = "El correo admite hasta 100 caracteres")
        @Schema(example = "diana@example.com", nullable = true)
        String correo) {
}
