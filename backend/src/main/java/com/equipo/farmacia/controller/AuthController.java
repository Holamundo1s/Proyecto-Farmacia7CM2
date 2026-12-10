package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.LoginRequest;
import com.equipo.farmacia.dto.LoginResponse;
import com.equipo.farmacia.dto.UsuarioResponse;
import com.equipo.farmacia.exception.ApiError;
import com.equipo.farmacia.security.JwtService;
import com.equipo.farmacia.security.LimiteIntentosLogin;
import com.equipo.farmacia.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(value = "/api/auth", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Autenticación", description = "Inicio de sesión con usuario y contraseña; devuelve un token JWT")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UsuarioService usuarioService;
    private final LimiteIntentosLogin limite;

    public AuthController(AuthenticationManager authenticationManager, JwtService jwtService,
                          UsuarioService usuarioService, LimiteIntentosLogin limite) {
        this.limite = limite;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.usuarioService = usuarioService;
    }

    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    @SecurityRequirements
    @Operation(summary = "Iniciar sesión",
            description = "Valida las credenciales contra la tabla usuario (BCrypt) y devuelve un token "
                    + "que se envía después en el encabezado Authorization: Bearer.")
    @ApiResponse(responseCode = "200", description = "Credenciales válidas")
    @ApiResponse(responseCode = "401", description = "Usuario o contraseña incorrectos, o cuenta inactiva",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @ApiResponse(responseCode = "429", description = "Cinco intentos fallidos en 15 minutos",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        if (limite.bloqueado(request.username())) {
            return error(HttpStatus.TOO_MANY_REQUESTS,
                    "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo");
        }
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.username(), request.password()));
        } catch (AuthenticationException exception) {
            limite.registrarFallo(request.username());
            return error(HttpStatus.UNAUTHORIZED, "Usuario o contraseña incorrectos");
        }
        limite.limpiar(request.username());
        UsuarioResponse usuario = usuarioService.findByUsername(request.username());
        JwtService.Token token = jwtService.generar(usuario.username(), usuario.rol());
        return ResponseEntity.ok(new LoginResponse(token.valor(), "Bearer", token.expiraEn(), usuario));
    }

    private static ResponseEntity<ApiError> error(HttpStatus status, String mensaje) {
        return ResponseEntity.status(status).body(new ApiError(status.value(), mensaje,
                OffsetDateTime.now(ZoneOffset.UTC), "/api/auth/login"));
    }

    @GetMapping("/me")
    @Operation(summary = "Usuario de la sesión actual")
    @ApiResponse(responseCode = "200", description = "Datos de la cuenta autenticada")
    public UsuarioResponse me(Principal principal) {
        return usuarioService.findByUsername(principal.getName());
    }
}
