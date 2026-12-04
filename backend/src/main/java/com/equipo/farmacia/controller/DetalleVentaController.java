package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.DetalleVentaResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.VentaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping(value = "/api/detalles-venta", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "DetalleVenta", description = "Consulta de partidas. Se crean y eliminan a través de /api/ventas")
@ApiResponses({
    @ApiResponse(responseCode = "400", description = "Solicitud inválida",
            content = @Content(schema = @Schema(implementation = ApiError.class))),
    @ApiResponse(responseCode = "404", description = "Recurso inexistente",
            content = @Content(schema = @Schema(implementation = ApiError.class))),
    @ApiResponse(responseCode = "422", description = "Regla de negocio no cumplida",
            content = @Content(schema = @Schema(implementation = ApiError.class))),
    @ApiResponse(responseCode = "500", description = "Error interno",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
})
public class DetalleVentaController {

    private final VentaService service;

    public DetalleVentaController(VentaService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Listar todas las partidas de venta")
    @ApiResponse(responseCode = "200", description = "Lista ordenada por identificador")
    public List<DetalleVentaResponse> findAll() {
        return service.findAllDetalles();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar partida por identificador")
    @ApiResponse(responseCode = "200", description = "Partida encontrada")
    public DetalleVentaResponse findById(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.findDetalleById(id);
    }
}
