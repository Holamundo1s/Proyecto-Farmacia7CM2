package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.CorreoRequest;
import com.equipo.farmacia.dto.MensajeResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.service.CorreoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(value = "/api/correos", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Correo", description = "Envío de notificaciones por Gmail SMTP")
public class CorreoController {

    private final CorreoService service;

    public CorreoController(CorreoService service) {
        this.service = service;
    }

    @PostMapping(value = "/prueba", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Enviar correo de prueba",
            description = "Comprueba la configuración SMTP enviando un mensaje al destinatario indicado.")
    @ApiResponse(responseCode = "200", description = "Correo enviado")
    @ApiResponse(responseCode = "400", description = "Datos inválidos",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @ApiResponse(responseCode = "422", description = "Correo no configurado",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @ApiResponse(responseCode = "502", description = "Fallo del servidor SMTP",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    public MensajeResponse enviar(@Valid @RequestBody CorreoRequest request) {
        service.enviarTexto(request.destinatario(), request.asunto(), request.mensaje());
        return new MensajeResponse("Correo enviado a " + request.destinatario(), OffsetDateTime.now(ZoneOffset.UTC));
    }
}
