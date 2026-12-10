package com.equipo.farmacia.security;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Bloquea temporalmente un usuario después de varios intentos fallidos para frenar ataques de fuerza bruta. */
@Component
public class LimiteIntentosLogin {

    private static final int MAX_FALLOS = 5;
    private static final Duration VENTANA = Duration.ofMinutes(15);

    private final Map<String, Deque<Instant>> fallos = new ConcurrentHashMap<>();

    public boolean bloqueado(String username) {
        Deque<Instant> intentos = fallos.get(clave(username));
        if (intentos == null) {
            return false;
        }
        synchronized (intentos) {
            depurar(intentos);
            return intentos.size() >= MAX_FALLOS;
        }
    }

    public void registrarFallo(String username) {
        Deque<Instant> intentos = fallos.computeIfAbsent(clave(username), k -> new ArrayDeque<>());
        synchronized (intentos) {
            depurar(intentos);
            intentos.addLast(Instant.now());
        }
    }

    public void limpiar(String username) {
        fallos.remove(clave(username));
    }

    private void depurar(Deque<Instant> intentos) {
        Instant limite = Instant.now().minus(VENTANA);
        while (!intentos.isEmpty() && intentos.peekFirst().isBefore(limite)) {
            intentos.removeFirst();
        }
    }

    private String clave(String username) {
        return username == null ? "" : username.trim().toLowerCase();
    }
}
