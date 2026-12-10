package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.MensajeResponse;
import com.equipo.farmacia.dto.VentaRequest;
import com.equipo.farmacia.dto.VentaResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.CorreoService;
import com.equipo.farmacia.service.PdfService;
import com.equipo.farmacia.service.VentaService;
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
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Validated
@RequestMapping(value = "/api/ventas", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Venta", description = "Registro de ventas de mostrador con sus partidas")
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
public class VentaController {

    private final VentaService service;
    private final CorreoService correoService;
    private final PdfService pdfService;

    public VentaController(VentaService service, CorreoService correoService, PdfService pdfService) {
        this.service = service;
        this.correoService = correoService;
        this.pdfService = pdfService;
    }

    @GetMapping
    @Operation(summary = "Listar ventas con sus partidas")
    @ApiResponse(responseCode = "200", description = "Lista ordenada por identificador")
    public List<VentaResponse> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Consultar venta por identificador")
    @ApiResponse(responseCode = "200", description = "Venta encontrada")
    public VentaResponse findById(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return service.findById(id);
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Registrar venta",
            description = "Transacción única: valida caducidad y stock de cada lote, toma el precio del catálogo, "
                    + "descuenta existencias y calcula el total. Si el cliente tiene correo, se le envía el "
                    + "ticket automáticamente por Gmail SMTP.")
    @ApiResponse(responseCode = "201", description = "Venta registrada, URL en Location")
    public ResponseEntity<VentaResponse> create(@Valid @RequestBody VentaRequest request) {
        VentaResponse response = service.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(response.idVenta()).toUri();
        return ResponseEntity.created(location).body(response);
    }

    @GetMapping(value = "/{id}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Descargar ticket en PDF", description = "Genera el ticket de la venta con OpenPDF.")
    @ApiResponse(responseCode = "200", description = "Archivo PDF", content = @Content(mediaType = "application/pdf"))
    public ResponseEntity<byte[]> ticketPdf(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        return ReporteController.pdf(pdfService.ticketVenta(service.findById(id)), "ticket-venta-" + id + ".pdf");
    }

    @PostMapping("/{id}/ticket")
    @Operation(summary = "Reenviar ticket por correo", description = "Envía el ticket al correo del cliente de la venta, con el PDF adjunto.")
    @ApiResponse(responseCode = "200", description = "Correo enviado")
    @ApiResponse(responseCode = "502", description = "Fallo del servidor SMTP",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    public MensajeResponse reenviarTicket(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        String correo = service.correoCliente(id);
        correoService.enviarTicket(service.findById(id), correo);
        return new MensajeResponse("Ticket de la venta " + id + " enviado a " + correo,
                OffsetDateTime.now(ZoneOffset.UTC));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Cancelar venta",
            description = "Regresa las piezas a cada lote y elimina la venta con sus partidas. "
                    + "Las ventas no se editan para conservar la trazabilidad.")
    @ApiResponse(responseCode = "204", description = "Venta cancelada", content = @Content)
    public ResponseEntity<Void> cancel(
            @Parameter(description = "Identificador positivo", example = "1")
            @PathVariable @Positive Integer id) {
        service.cancel(id);
        return ResponseEntity.noContent().build();
    }
}
