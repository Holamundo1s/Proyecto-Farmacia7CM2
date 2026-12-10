package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.DetalleVentaResponse;
import com.equipo.farmacia.dto.LoteResponse;
import com.equipo.farmacia.dto.VentaResponse;
import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

/** Genera los documentos PDF de la farmacia con OpenPDF: ticket de venta y reportes. */
@Service
public class PdfService {

    private static final java.time.ZoneId ZONA = java.time.ZoneId.of("America/Mexico_City");
    private static final Color VINO = new Color(0x80, 0x00, 0x20);
    private static final Color GRIS = new Color(0xF1, 0xF1, 0xF1);
    private static final DateTimeFormatter FECHA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final DateTimeFormatter FECHA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private static final Font TITULO = new Font(Font.HELVETICA, 16, Font.BOLD, VINO);
    private static final Font SUBTITULO = new Font(Font.HELVETICA, 10, Font.NORMAL, Color.DARK_GRAY);
    private static final Font NORMAL = new Font(Font.HELVETICA, 9, Font.NORMAL);
    private static final Font NEGRITA = new Font(Font.HELVETICA, 9, Font.BOLD);
    private static final Font ENCABEZADO = new Font(Font.HELVETICA, 9, Font.BOLD, Color.WHITE);

    public byte[] ticketVenta(VentaResponse venta) {
        return generar(PageSize.A5, doc -> {
            encabezado(doc, "Ticket de compra #" + venta.idVenta(), venta.fechaHora().format(FECHA_HORA));
            doc.add(new Paragraph("Cliente: " + (venta.nombreCliente() == null ? "Público en general"
                    : venta.nombreCliente()), NORMAL));
            doc.add(new Paragraph("Atendió: " + venta.nombreEmpleado(), NORMAL));
            doc.add(Chunk.NEWLINE);
            PdfPTable tabla = tabla(new float[]{5, 1.2f, 2, 2}, "Producto", "Cant.", "Precio", "Subtotal");
            for (DetalleVentaResponse p : venta.partidas()) {
                celda(tabla, p.nombreProducto() + "\nLote " + p.codigoLote(), Element.ALIGN_LEFT);
                celda(tabla, String.valueOf(p.cantidad()), Element.ALIGN_CENTER);
                celda(tabla, dinero(p.precioUnitario()), Element.ALIGN_RIGHT);
                celda(tabla, dinero(p.subtotal()), Element.ALIGN_RIGHT);
            }
            total(tabla, 3, "Total", dinero(venta.totalVenta()));
            doc.add(tabla);
            doc.add(Chunk.NEWLINE);
            doc.add(new Paragraph("Gracias por su compra. Conserve este ticket para cualquier aclaración.", SUBTITULO));
        });
    }

    public byte[] reporteInventario(List<LoteResponse> lotes) {
        return generar(PageSize.LETTER.rotate(), doc -> {
            encabezado(doc, "Reporte de inventario por lote", "Generado el " + LocalDateTime.now(ZONA).format(FECHA_HORA));
            long vencidos = lotes.stream().filter(l -> "VENCIDO".equals(l.estado())).count();
            long porCaducar = lotes.stream().filter(l -> "POR_CADUCAR".equals(l.estado())).count();
            int piezas = lotes.stream().mapToInt(LoteResponse::stockActual).sum();
            doc.add(new Paragraph(lotes.size() + " lotes, " + piezas + " piezas en existencia, "
                    + porCaducar + " por caducar y " + vencidos + " vencidos.", NORMAL));
            doc.add(Chunk.NEWLINE);
            PdfPTable tabla = tabla(new float[]{2, 5, 4, 1.5f, 2, 2, 2.2f},
                    "Lote", "Medicamento", "Proveedor", "Stock", "Ingreso", "Caducidad", "Estado");
            for (LoteResponse l : lotes) {
                celda(tabla, l.codigoLote(), Element.ALIGN_LEFT);
                celda(tabla, l.nombreProducto(), Element.ALIGN_LEFT);
                celda(tabla, l.nombreEmpresa(), Element.ALIGN_LEFT);
                celda(tabla, String.valueOf(l.stockActual()), Element.ALIGN_RIGHT);
                celda(tabla, l.fechaIngreso().format(FECHA), Element.ALIGN_CENTER);
                celda(tabla, l.fechaCaducidad().format(FECHA), Element.ALIGN_CENTER);
                celda(tabla, l.estado().replace('_', ' '), Element.ALIGN_CENTER);
            }
            doc.add(tabla);
        });
    }

    public byte[] reporteVentas(List<VentaResponse> ventas, LocalDate desde, LocalDate hasta) {
        return generar(PageSize.LETTER, doc -> {
            encabezado(doc, "Reporte de ventas", "Del " + desde.format(FECHA) + " al " + hasta.format(FECHA));
            BigDecimal total = ventas.stream().map(VentaResponse::totalVenta).reduce(BigDecimal.ZERO, BigDecimal::add);
            int piezas = ventas.stream().flatMap(v -> v.partidas().stream()).mapToInt(DetalleVentaResponse::cantidad).sum();
            doc.add(new Paragraph(ventas.size() + " ventas, " + piezas + " piezas vendidas, ingreso total "
                    + dinero(total) + ".", NORMAL));
            doc.add(Chunk.NEWLINE);
            PdfPTable tabla = tabla(new float[]{1.2f, 3, 4, 4, 1.5f, 2.3f},
                    "Venta", "Fecha", "Cliente", "Atendió", "Piezas", "Total");
            for (VentaResponse v : ventas) {
                celda(tabla, "#" + v.idVenta(), Element.ALIGN_CENTER);
                celda(tabla, v.fechaHora().format(FECHA_HORA), Element.ALIGN_LEFT);
                celda(tabla, v.nombreCliente() == null ? "Público en general" : v.nombreCliente(), Element.ALIGN_LEFT);
                celda(tabla, v.nombreEmpleado(), Element.ALIGN_LEFT);
                celda(tabla, String.valueOf(v.partidas().stream().mapToInt(DetalleVentaResponse::cantidad).sum()),
                        Element.ALIGN_RIGHT);
                celda(tabla, dinero(v.totalVenta()), Element.ALIGN_RIGHT);
            }
            total(tabla, 5, "Total del periodo", dinero(total));
            doc.add(tabla);
        });
    }

    private interface Contenido {
        void escribir(Document doc) throws DocumentException;
    }

    private byte[] generar(Rectangle tamano, Contenido contenido) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(tamano, 36, 36, 36, 36);
        try {
            PdfWriter.getInstance(doc, out);
            doc.addTitle("Farmacia 7CM2");
            doc.addCreator("API de Farmacia 7CM2");
            doc.open();
            contenido.escribir(doc);
        } catch (DocumentException exception) {
            throw new IllegalStateException("No se pudo generar el PDF", exception);
        } finally {
            doc.close();
        }
        return out.toByteArray();
    }

    private void encabezado(Document doc, String titulo, String detalle) throws DocumentException {
        doc.add(new Paragraph("Farmacia 7CM2", new Font(Font.HELVETICA, 10, Font.BOLD, Color.GRAY)));
        doc.add(new Paragraph(titulo, TITULO));
        doc.add(new Paragraph(detalle, SUBTITULO));
        doc.add(Chunk.NEWLINE);
    }

    private PdfPTable tabla(float[] anchos, String... columnas) {
        PdfPTable tabla = new PdfPTable(anchos);
        tabla.setWidthPercentage(100);
        tabla.setHeaderRows(1);
        for (String columna : columnas) {
            PdfPCell celda = new PdfPCell(new Phrase(columna, ENCABEZADO));
            celda.setBackgroundColor(VINO);
            celda.setPadding(5);
            tabla.addCell(celda);
        }
        return tabla;
    }

    private void celda(PdfPTable tabla, String texto, int alineacion) {
        PdfPCell celda = new PdfPCell(new Phrase(texto == null ? "" : texto, NORMAL));
        celda.setHorizontalAlignment(alineacion);
        celda.setPadding(4);
        celda.setBorderColor(Color.LIGHT_GRAY);
        tabla.addCell(celda);
    }

    private void total(PdfPTable tabla, int columnas, String etiqueta, String valor) {
        PdfPCell celda = new PdfPCell(new Phrase(etiqueta, NEGRITA));
        celda.setColspan(columnas);
        celda.setHorizontalAlignment(Element.ALIGN_RIGHT);
        celda.setBackgroundColor(GRIS);
        celda.setPadding(5);
        tabla.addCell(celda);
        PdfPCell monto = new PdfPCell(new Phrase(valor, NEGRITA));
        monto.setHorizontalAlignment(Element.ALIGN_RIGHT);
        monto.setBackgroundColor(GRIS);
        monto.setPadding(5);
        tabla.addCell(monto);
    }

    private String dinero(BigDecimal valor) {
        // NumberFormat no es seguro entre hilos, por eso se crea en cada uso.
        return NumberFormat.getCurrencyInstance(Locale.forLanguageTag("es-MX")).format(valor);
    }
}
