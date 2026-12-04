package com.equipo.farmacia.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "Salud", description = "Estado del servicio")
public class SaludController {

    @GetMapping("/health")
    @Operation(summary = "Verificar que el servicio está activo",
            description = "Respuesta mínima usada por el health check de Render.")
    public Map<String, String> salud() {
        return Map.of("estado", "UP");
    }
}
