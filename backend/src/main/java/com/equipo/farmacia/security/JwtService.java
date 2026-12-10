package com.equipo.farmacia.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Emite y valida tokens JWT firmados con HMAC-SHA256. */
@Service
public class JwtService {

    private static final Logger LOGGER = LoggerFactory.getLogger(JwtService.class);
    private static final String EMISOR = "farmacia-7cm2";

    private final SecretKey key;
    private final Duration vigencia;

    public JwtService(@Value("${farmacia.jwt.secret:}") String secret,
                      @Value("${farmacia.jwt.expiration-minutes:480}") long minutos) {
        if (secret == null || secret.isBlank()) {
            // Sin secreto configurado se genera uno aleatorio: los tokens dejan de valer al reiniciar.
            byte[] aleatorio = new byte[48];
            new SecureRandom().nextBytes(aleatorio);
            secret = Base64.getEncoder().encodeToString(aleatorio);
            LOGGER.warn("JWT_SECRET no está definido; se usa una clave temporal (solo para desarrollo)");
        }
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET debe tener al menos 32 caracteres");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.vigencia = Duration.ofMinutes(minutos);
    }

    public Token generar(String username, String rol) {
        Instant ahora = Instant.now();
        Instant expira = ahora.plus(vigencia);
        String token = Jwts.builder()
                .issuer(EMISOR)
                .subject(username)
                .claim("rol", rol)
                .issuedAt(Date.from(ahora))
                .expiration(Date.from(expira))
                .signWith(key)
                .compact();
        return new Token(token, expira);
    }

    /** Devuelve el usuario del token si la firma, el emisor y la vigencia son válidos. */
    public Optional<String> validar(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).requireIssuer(EMISOR).build()
                    .parseSignedClaims(token).getPayload();
            return Optional.ofNullable(claims.getSubject());
        } catch (JwtException | IllegalArgumentException exception) {
            return Optional.empty();
        }
    }

    public record Token(String valor, Instant expiraEn) {
    }
}
