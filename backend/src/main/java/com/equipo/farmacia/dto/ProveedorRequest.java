package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProveedorRequest(
        @NotBlank(message = "El nombre de la empresa es obligatorio")
        @Size(max = 150, message = "El nombre admite hasta 150 caracteres")
        @Schema(example = "Distribuidora de prueba")
        String nombreEmpresa,
        @Size(max = 15, message = "El teléfono admite hasta 15 caracteres")
        @Schema(example = "5512345678")
        String telefono,
        @Email(message = "El correo debe tener un formato válido")
        @Size(max = 100, message = "El correo admite hasta 100 caracteres")
        @Schema(example = "pedidos@example.com")
        String correo) {
}
