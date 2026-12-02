package com.equipo.farmacia.exception;

import java.time.OffsetDateTime;

public record ApiError(int codigo, String mensaje, OffsetDateTime timestamp, String ruta) {
}
