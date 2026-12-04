package com.equipo.farmacia.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.List;

public record VentaRequest(
        @Positive(message = "El id de cliente debe ser positivo")
        @Schema(description = "Opcional. Si el cliente tiene correo se le envía el ticket", example = "1",
                nullable = true)
        Integer idCliente,
        @NotNull(message = "El empleado es obligatorio")
        @Positive(message = "El id de empleado debe ser positivo")
        @Schema(example = "2")
        Integer idEmpleado,
        @NotEmpty(message = "La venta debe tener al menos una partida")
        @Valid
        List<ItemVentaRequest> partidas) {
}
