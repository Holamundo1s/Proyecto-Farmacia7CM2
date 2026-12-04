package com.equipo.farmacia.dto;

public record EmpleadoResponse(Integer idEmpleado, String nombre, String apellidos, String puesto,
                               String rfc, String telefono, Boolean activo) {
}
