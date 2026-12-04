package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.ArchivoResponse;
import com.equipo.farmacia.entity.Archivo;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.ArchivoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Validated
@RequestMapping("/api/archivos")
@Tag(name = "Archivo", description = "Subida, almacenamiento y descarga de archivos (recetas, fichas, imágenes)")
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
public class ArchivoController {

    private final ArchivoService service;

    public ArchivoController(ArchivoService service) {
        this.service = service;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Listar archivos", description = "Devuelve solo los metadatos y la URL de descarga.")
    @ApiResponse(responseCode = "200", description = "Lista ordenada por identificador")
    public List<ArchivoResponse> findAll() {
        return service.findAll();
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Consultar metadatos de un archivo")
    @ApiResponse(responseCode = "200", description = "Archivo encontrado")
    public ArchivoResponse findById(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.findById(id);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Subir archivo",
            description = "Acepta pdf, png, jpg, jpeg, webp y txt hasta 10 MB. Limpia el nombre, calcula la huella "
                    + "SHA-256 y guarda el contenido en la base de datos. Opcionalmente se asocia a un medicamento.")
    @ApiResponse(responseCode = "201", description = "Archivo almacenado, URL en Location")
    @ApiResponse(responseCode = "413", description = "Archivo demasiado grande",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    public ResponseEntity<ArchivoResponse> upload(
            @Parameter(description = "Archivo a subir") @RequestPart("archivo") MultipartFile archivo,
            @Parameter(description = "Medicamento al que pertenece (opcional)", example = "1")
            @RequestParam(required = false) @Positive Integer idMedicamento) {
        ArchivoResponse response = service.upload(archivo, idMedicamento);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(response.idArchivo()).toUri();
        return ResponseEntity.created(location).body(response);
    }

    @GetMapping("/{id}/descarga")
    @Operation(summary = "Descargar archivo", description = "Devuelve el contenido con su tipo MIME original.")
    @ApiResponse(responseCode = "200", description = "Contenido del archivo",
            content = @Content(mediaType = "application/octet-stream"))
    public ResponseEntity<byte[]> download(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        Archivo archivo = service.download(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(archivo.getTipoContenido()))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(archivo.getNombreOriginal()).build().toString())
                .body(archivo.getDatos());
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar archivo")
    @ApiResponse(responseCode = "204", description = "Archivo eliminado", content = @Content)
    public ResponseEntity<Void> delete(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
