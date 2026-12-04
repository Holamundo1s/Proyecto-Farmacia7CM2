package com.equipo.farmacia.dto;

import java.time.OffsetDateTime;

public record MensajeResponse(String mensaje, OffsetDateTime timestamp) {
}
