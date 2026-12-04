package com.equipo.farmacia.exception;

/** Regla de negocio no cumplida (stock insuficiente, lote vencido, etc.). Responde 422. */
public class BusinessException extends RuntimeException {

    public BusinessException(String message) {
        super(message);
    }
}
