package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Alta o edición de una cuenta. En la edición, la contraseña vacía conserva la actual. */
public record UsuarioRequest(
        @Schema(example = "cajero1")
        @NotBlank @Size(min = 3, max = 50)
        @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "solo letras, números, punto, guion y guion bajo")
        String username,
        @Schema(example = "Cambiar.2026", description = "Mínimo 8 caracteres; opcional al editar")
        @Size(max = 72) String password,
        @Schema(example = "EMPLEADO", allowableValues = {"ADMIN", "EMPLEADO"})
        @NotBlank @Pattern(regexp = "ADMIN|EMPLEADO", message = "debe ser ADMIN o EMPLEADO") String rol,
        @Schema(example = "2") @Positive Integer idEmpleado,
        Boolean activo) {
}
