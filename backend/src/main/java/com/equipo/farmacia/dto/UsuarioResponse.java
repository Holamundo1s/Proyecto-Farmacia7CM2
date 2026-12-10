package com.equipo.farmacia.dto;

import java.time.LocalDateTime;

public record UsuarioResponse(Integer idUsuario, String username, String rol, Integer idEmpleado,
                              String nombreEmpleado, Boolean activo, LocalDateTime fechaCreacion) {
}
