package com.equipo.farmacia.event;

import com.equipo.farmacia.service.CorreoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Envía el ticket por correo de forma automática y asíncrona, solo si la venta se confirmó.
 * Un fallo de SMTP se registra en el log y no revierte la venta.
 */
@Component
public class VentaCorreoListener {

    private static final Logger LOGGER = LoggerFactory.getLogger(VentaCorreoListener.class);

    private final CorreoService correoService;

    public VentaCorreoListener(CorreoService correoService) {
        this.correoService = correoService;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onVentaRegistrada(VentaRegistradaEvent event) {
        if (event.correoCliente() == null || !correoService.estaConfigurado()) {
            return;
        }
        try {
            correoService.enviarTicket(event.venta(), event.correoCliente());
            LOGGER.info("Ticket de la venta {} enviado a {}", event.venta().idVenta(), event.correoCliente());
        } catch (RuntimeException exception) {
            LOGGER.warn("No se pudo enviar el ticket de la venta {}", event.venta().idVenta(), exception);
        }
    }
}
