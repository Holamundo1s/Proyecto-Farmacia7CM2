package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.EmpleadoRequest;
import com.equipo.farmacia.dto.EmpleadoResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.EmpleadoService;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Validated
@RequestMapping(value = "/api/empleados", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Empleado", description = "Administración de empleados")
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
public class EmpleadoController {

    private final EmpleadoService service;

    public EmpleadoController(EmpleadoService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Listar empleados")
    @ApiResponse(responseCode = "200", description = "Lista ordenada por identificador")
    public List<EmpleadoResponse> findAll(
            @Parameter(description = "true para listar solo empleados activos", example = "false")
            @RequestParam(defaultValue = "false") boolean soloActivos) {
        return service.findAll(soloActivos);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar por identificador")
    @ApiResponse(responseCode = "200", description = "Recurso encontrado")
    public EmpleadoResponse findById(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.findById(id);
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Crear empleado")
    @ApiResponse(responseCode = "201", description = "Recurso creado, URL en Location")
    public ResponseEntity<EmpleadoResponse> create(@Valid @RequestBody EmpleadoRequest request) {
        EmpleadoResponse response = service.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(response.idEmpleado()).toUri();
        return ResponseEntity.created(location).body(response);
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Reemplazar los datos de empleado",
            description = "Los campos opcionales omitidos se guardan como null.")
    @ApiResponse(responseCode = "200", description = "Recurso actualizado")
    public EmpleadoResponse update(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id,
            @Valid @RequestBody EmpleadoRequest request) {
        return service.update(id, request);
    }

    @PatchMapping("/{id}/reactivar")
    @Operation(summary = "Reactivar empleado", description = "Revierte el borrado lógico.")
    @ApiResponse(responseCode = "200", description = "Empleado activo")
    public EmpleadoResponse reactivar(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.reactivar(id);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar empleado",
            description = "Borrado lógico: el empleado queda inactivo y conserva su historial.")
    @ApiResponse(responseCode = "204", description = "Recurso eliminado", content = @Content)
    public ResponseEntity<Void> delete(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
