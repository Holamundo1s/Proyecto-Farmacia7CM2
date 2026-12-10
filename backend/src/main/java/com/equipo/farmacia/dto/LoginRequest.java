package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @Schema(example = "admin") @NotBlank @Size(max = 50) String username,
        @Schema(example = "********") @NotBlank @Size(max = 72) String password) {
}
