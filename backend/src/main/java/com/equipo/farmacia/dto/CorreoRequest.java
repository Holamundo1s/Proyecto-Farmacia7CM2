package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CorreoRequest(
        @NotBlank(message = "El destinatario es obligatorio")
        @Email(message = "El destinatario no tiene un formato válido")
        @Schema(example = "alguien@example.com")
        String destinatario,
        @NotBlank(message = "El asunto es obligatorio")
        @Size(max = 150, message = "El asunto admite hasta 150 caracteres")
        @Schema(example = "Prueba de la API de Farmacia")
        String asunto,
        @NotBlank(message = "El mensaje es obligatorio")
        @Schema(example = "Este es un correo de prueba enviado desde Spring Boot.")
        String mensaje) {
}
