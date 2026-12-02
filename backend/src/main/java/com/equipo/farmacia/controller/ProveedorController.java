package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.ProveedorRequest;
import com.equipo.farmacia.dto.ProveedorResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.ProveedorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Validated
@RequestMapping(value = "/api/proveedores", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Proveedor", description = "Administración de proveedores")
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
public class ProveedorController {

    private final ProveedorService service;

    public ProveedorController(ProveedorService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Listar proveedores")
    @ApiResponse(responseCode = "200", description = "Lista ordenada por identificador")
    public List<ProveedorResponse> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar por identificador")
    @ApiResponse(responseCode = "200", description = "Recurso encontrado")
    public ProveedorResponse findById(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.findById(id);
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Crear proveedor")
    @ApiResponse(responseCode = "201", description = "Recurso creado, URL en Location")
    public ResponseEntity<ProveedorResponse> create(@Valid @RequestBody ProveedorRequest request) {
        ProveedorResponse response = service.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(response.idProveedor()).toUri();
        return ResponseEntity.created(location).body(response);
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Reemplazar los datos de proveedor",
            description = "Los campos opcionales omitidos se guardan como null.")
    @ApiResponse(responseCode = "200", description = "Recurso actualizado")
    public ProveedorResponse update(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id,
            @Valid @RequestBody ProveedorRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar proveedor",
            description = "Devuelve 409 si existen registros que lo referencian.")
    @ApiResponse(responseCode = "204", description = "Recurso eliminado", content = @Content)
    public ResponseEntity<Void> delete(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
