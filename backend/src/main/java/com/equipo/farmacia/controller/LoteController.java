package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.LoteRequest;
import com.equipo.farmacia.dto.LoteResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.LoteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Validated
@RequestMapping(value = "/api/lotes", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Lote", description = "Inventario por lote y caducidad")
@ApiResponses({
    @ApiResponse(responseCode = "400", description = "Solicitud inválida",
            content = @Content(schema = @Schema(implementation = ApiError.class))),
    @ApiResponse(responseCode = "404", description = "Recurso inexistente",
            content = @Content(schema = @Schema(implementation = ApiError.class))),
    @ApiResponse(responseCode = "409", description = "Dato duplicado o recurso referenciado",
            content = @Content(schema = @Schema(implementation = ApiError.class))),
    @ApiResponse(responseCode = "500", description = "Error interno",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
})
public class LoteController {

    private final LoteService service;

    public LoteController(LoteService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Listar lotes")
    @ApiResponse(responseCode = "200", description = "Lista ordenada por identificador")
    public List<LoteResponse> findAll() {
        return service.findAll();
    }

    @GetMapping("/por-caducar")
    @Operation(summary = "Alerta de caducidad",
            description = "Lotes con existencias que vencen dentro de los próximos días, ordenados por caducidad (FEFO).")
    @ApiResponse(responseCode = "200", description = "Lotes por caducar")
    public List<LoteResponse> porCaducar(
            @Parameter(description = "Días hacia adelante (1 a 365)", example = "30")
            @RequestParam(defaultValue = "30") @Min(1) @Max(365) int dias) {
        return service.findPorCaducar(dias);
    }

    @GetMapping("/vencidos")
    @Operation(summary = "Lotes vencidos con existencias", description = "Mercancía que ya no puede venderse (merma).")
    @ApiResponse(responseCode = "200", description = "Lotes vencidos")
    public List<LoteResponse> vencidos() {
        return service.findVencidos();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar por identificador")
    @ApiResponse(responseCode = "200", description = "Recurso encontrado")
    public LoteResponse findById(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.findById(id);
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Crear lote")
    @ApiResponse(responseCode = "201", description = "Recurso creado, URL en Location")
    public ResponseEntity<LoteResponse> create(@Valid @RequestBody LoteRequest request) {
        LoteResponse response = service.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(response.idLote()).toUri();
        return ResponseEntity.created(location).body(response);
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Reemplazar los datos de lote",
            description = "Los campos opcionales omitidos se guardan como null.")
    @ApiResponse(responseCode = "200", description = "Recurso actualizado")
    public LoteResponse update(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id,
            @Valid @RequestBody LoteRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar lote",
            description = "Devuelve 409 si el lote ya aparece en alguna venta.")
    @ApiResponse(responseCode = "204", description = "Recurso eliminado", content = @Content)
    public ResponseEntity<Void> delete(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
