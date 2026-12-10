package com.equipo.farmacia.security;

import com.equipo.farmacia.exception.ApiError;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

/** Respuestas 401 y 403 con el mismo formato JSON que el resto de los errores de la API. */
@Component
public class RespuestasSeguridad {

    private final ObjectMapper mapper;

    public RespuestasSeguridad(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public AuthenticationEntryPoint noAutenticado() {
        return (request, response, exception) -> escribir(response, HttpStatus.UNAUTHORIZED,
                "Inicia sesión: falta el token o ya expiró", request.getRequestURI());
    }

    public AccessDeniedHandler sinPermiso() {
        return (request, response, exception) -> escribir(response, HttpStatus.FORBIDDEN,
                "Tu rol no tiene permiso para esta operación", request.getRequestURI());
    }

    private void escribir(HttpServletResponse response, HttpStatus status, String mensaje, String ruta)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        mapper.writeValue(response.getWriter(),
                new ApiError(status.value(), mensaje, OffsetDateTime.now(ZoneOffset.UTC), ruta));
    }
}
