package com.equipo.farmacia.controller;

import com.equipo.farmacia.dto.LoteResponse;
import com.equipo.farmacia.dto.ResumenResponse;
import com.equipo.farmacia.dto.VentaResponse;
import com.equipo.farmacia.exception.BusinessException;
import com.equipo.farmacia.service.ClienteService;
import com.equipo.farmacia.service.LoteService;
import com.equipo.farmacia.service.MedicamentoService;
import com.equipo.farmacia.service.PdfService;
import com.equipo.farmacia.service.VentaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.function.Predicate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reportes")
@Tag(name = "Reporte", description = "Indicadores del panel y reportes en PDF")
public class ReporteController {

    private final VentaService ventaService;
    private final LoteService loteService;
    private final MedicamentoService medicamentoService;
    private final ClienteService clienteService;
    private final PdfService pdfService;

    public ReporteController(VentaService ventaService, LoteService loteService,
                             MedicamentoService medicamentoService, ClienteService clienteService,
                             PdfService pdfService) {
        this.ventaService = ventaService;
        this.loteService = loteService;
        this.medicamentoService = medicamentoService;
        this.clienteService = clienteService;
        this.pdfService = pdfService;
    }

    @GetMapping(value = "/resumen", produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Indicadores del día, del mes y del inventario")
    @ApiResponse(responseCode = "200", description = "Resumen calculado al momento")
    public ResumenResponse resumen() {
        LocalDate hoy = LocalDate.now(java.time.ZoneId.of("America/Mexico_City"));
        YearMonth mes = YearMonth.from(hoy);
        List<VentaResponse> ventas = ventaService.findAll();
        List<VentaResponse> deHoy = filtrar(ventas, v -> v.fechaHora().toLocalDate().equals(hoy));
        List<VentaResponse> delMes = filtrar(ventas, v -> YearMonth.from(v.fechaHora()).equals(mes));
        List<LoteResponse> lotes = loteService.findAll();
        return new ResumenResponse(deHoy.size(), suma(deHoy), delMes.size(), suma(delMes),
                contar(lotes, "POR_CADUCAR"), contar(lotes, "VENCIDO"), contar(lotes, "AGOTADO"),
                medicamentoService.findAll().size(), clienteService.findAll().size());
    }

    @GetMapping(value = "/inventario/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Reporte de inventario en PDF", description = "Todos los lotes con su stock, caducidad y estado.")
    @ApiResponse(responseCode = "200", description = "Archivo PDF", content = @Content(mediaType = "application/pdf"))
    public ResponseEntity<byte[]> inventarioPdf() {
        return pdf(pdfService.reporteInventario(loteService.findAll()), "inventario-" + LocalDate.now() + ".pdf");
    }

    @GetMapping(value = "/ventas/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Reporte de ventas por periodo en PDF")
    @ApiResponse(responseCode = "200", description = "Archivo PDF", content = @Content(mediaType = "application/pdf"))
    public ResponseEntity<byte[]> ventasPdf(
            @Parameter(description = "Fecha inicial (incluida)", example = "2026-12-01")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @Parameter(description = "Fecha final (incluida)", example = "2026-12-31")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        if (hasta.isBefore(desde)) {
            throw new BusinessException("La fecha final no puede ser anterior a la inicial");
        }
        List<VentaResponse> ventas = filtrar(ventaService.findAll(), v -> {
            LocalDate fecha = v.fechaHora().toLocalDate();
            return !fecha.isBefore(desde) && !fecha.isAfter(hasta);
        });
        return pdf(pdfService.reporteVentas(ventas, desde, hasta), "ventas-" + desde + "-a-" + hasta + ".pdf");
    }

    static ResponseEntity<byte[]> pdf(byte[] contenido, String nombre) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(nombre).build().toString())
                .body(contenido);
    }

    private static List<VentaResponse> filtrar(List<VentaResponse> ventas, Predicate<VentaResponse> condicion) {
        return ventas.stream().filter(condicion).toList();
    }

    private static BigDecimal suma(List<VentaResponse> ventas) {
        return ventas.stream().map(VentaResponse::totalVenta).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static long contar(List<LoteResponse> lotes, String estado) {
        return lotes.stream().filter(l -> estado.equals(l.estado())).count();
    }
}
