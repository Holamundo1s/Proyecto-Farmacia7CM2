package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.DetalleVentaResponse;
import com.equipo.farmacia.dto.VentaResponse;
import com.equipo.farmacia.exception.BusinessException;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.time.format.DateTimeFormatter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailSendException;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

/** Envío de correos mediante el SMTP de Gmail (contraseña de aplicación). */
@Service
public class CorreoService {

    private static final DateTimeFormatter FECHA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final JavaMailSender mailSender;
    private final PdfService pdfService;
    private final String username;
    private final String from;

    public CorreoService(JavaMailSender mailSender, PdfService pdfService,
                         @Value("${spring.mail.username:}") String username,
                         @Value("${farmacia.mail.from:}") String from) {
        this.mailSender = mailSender;
        this.pdfService = pdfService;
        this.username = username;
        this.from = from == null || from.isBlank() ? username : from;
    }

    public boolean estaConfigurado() {
        return username != null && !username.isBlank();
    }

    public void enviarTexto(String destinatario, String asunto, String mensaje) {
        String html = "<p>" + HtmlUtils.htmlEscape(mensaje).replace("\n", "<br>") + "</p>"
                + "<hr><small>Enviado por la API de Farmacia 7CM2</small>";
        enviarHtml(destinatario, asunto, html, null, null);
    }

    /** Ticket de compra en HTML con las partidas y el total de la venta. */
    public void enviarTicket(VentaResponse venta, String destinatario) {
        StringBuilder filas = new StringBuilder();
        for (DetalleVentaResponse partida : venta.partidas()) {
            filas.append("<tr><td>").append(HtmlUtils.htmlEscape(partida.nombreProducto()))
                    .append("</td><td align='center'>").append(partida.cantidad())
                    .append("</td><td align='right'>$").append(partida.precioUnitario())
                    .append("</td><td align='right'>$").append(partida.subtotal()).append("</td></tr>");
        }
        String cliente = venta.nombreCliente() != null ? HtmlUtils.htmlEscape(venta.nombreCliente()) : "cliente";
        String html = """
                <h2 style="color:#800020">Farmacia 7CM2 - Ticket de compra</h2>
                <p>Hola %s, gracias por tu compra.</p>
                <p><b>Venta:</b> #%d<br><b>Fecha:</b> %s<br><b>Atendió:</b> %s</p>
                <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">
                <tr style="background:#eee"><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr>
                %s
                <tr><td colspan="3" align="right"><b>Total</b></td><td align="right"><b>$%s</b></td></tr>
                </table>
                <p><small>Adjuntamos el ticket en PDF. Este correo se generó automáticamente.</small></p>
                """.formatted(cliente, venta.idVenta(), venta.fechaHora().format(FECHA),
                HtmlUtils.htmlEscape(venta.nombreEmpleado()), filas, venta.totalVenta());
        enviarHtml(destinatario, "Ticket de compra #" + venta.idVenta() + " - Farmacia 7CM2", html,
                "ticket-venta-" + venta.idVenta() + ".pdf", pdfService.ticketVenta(venta));
    }

    private void enviarHtml(String destinatario, String asunto, String html, String adjunto, byte[] pdf) {
        if (!estaConfigurado()) {
            throw new BusinessException("El correo no está configurado. Define MAIL_USERNAME y MAIL_PASSWORD.");
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, pdf != null, "UTF-8");
            helper.setFrom(from);
            helper.setTo(destinatario);
            helper.setSubject(asunto);
            helper.setText(html, true);
            if (pdf != null) {
                helper.addAttachment(adjunto, new ByteArrayResource(pdf), "application/pdf");
            }
            mailSender.send(message);
        } catch (MessagingException exception) {
            throw new MailSendException("No se pudo construir el correo", exception);
        }
    }
}
