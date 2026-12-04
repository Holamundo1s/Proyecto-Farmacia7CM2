package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.DetalleVentaResponse;
import com.equipo.farmacia.dto.ItemVentaRequest;
import com.equipo.farmacia.dto.VentaRequest;
import com.equipo.farmacia.dto.VentaResponse;
import com.equipo.farmacia.entity.Cliente;
import com.equipo.farmacia.entity.DetalleVenta;
import com.equipo.farmacia.entity.Empleado;
import com.equipo.farmacia.entity.Lote;
import com.equipo.farmacia.entity.Venta;
import com.equipo.farmacia.event.VentaRegistradaEvent;
import com.equipo.farmacia.exception.BusinessException;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.ClienteRepository;
import com.equipo.farmacia.repository.DetalleVentaRepository;
import com.equipo.farmacia.repository.EmpleadoRepository;
import com.equipo.farmacia.repository.LoteRepository;
import com.equipo.farmacia.repository.VentaRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class VentaService {

    private final VentaRepository ventaRepository;
    private final DetalleVentaRepository detalleRepository;
    private final LoteRepository loteRepository;
    private final ClienteRepository clienteRepository;
    private final EmpleadoRepository empleadoRepository;
    private final ApplicationEventPublisher eventPublisher;

    public VentaService(VentaRepository ventaRepository, DetalleVentaRepository detalleRepository,
                        LoteRepository loteRepository, ClienteRepository clienteRepository,
                        EmpleadoRepository empleadoRepository, ApplicationEventPublisher eventPublisher) {
        this.ventaRepository = ventaRepository;
        this.detalleRepository = detalleRepository;
        this.loteRepository = loteRepository;
        this.clienteRepository = clienteRepository;
        this.empleadoRepository = empleadoRepository;
        this.eventPublisher = eventPublisher;
    }

    public List<VentaResponse> findAll() {
        return ventaRepository.findAll(Sort.by("idVenta")).stream().map(this::toResponse).toList();
    }

    public VentaResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    public List<DetalleVentaResponse> findAllDetalles() {
        return detalleRepository.findAll(Sort.by("idDetalle")).stream().map(this::toDetalleResponse).toList();
    }

    public DetalleVentaResponse findDetalleById(Integer id) {
        return detalleRepository.findById(id).map(this::toDetalleResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Detalle de venta con id " + id + " no encontrado"));
    }

    /**
     * Registra la venta en una sola transacción: bloquea los lotes, valida caducidad y stock,
     * toma el precio del catálogo, descuenta existencias y calcula subtotales y total.
     * Si cualquier partida falla, no se guarda nada.
     */
    @Transactional
    public VentaResponse create(VentaRequest request) {
        Empleado empleado = empleadoRepository.findById(request.idEmpleado())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Empleado con id " + request.idEmpleado() + " no encontrado"));
        if (!Boolean.TRUE.equals(empleado.getActivo())) {
            throw new BusinessException("El empleado " + empleado.getIdEmpleado() + " está inactivo");
        }
        Cliente cliente = null;
        if (request.idCliente() != null) {
            cliente = clienteRepository.findById(request.idCliente())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Cliente con id " + request.idCliente() + " no encontrado"));
        }

        // Agrupa partidas repetidas del mismo lote y las ordena por id para bloquear siempre en el mismo orden.
        Map<Integer, Integer> cantidades = new TreeMap<>();
        for (ItemVentaRequest item : request.partidas()) {
            cantidades.merge(item.idLote(), item.cantidad(), Integer::sum);
        }

        LocalDate hoy = LocalDate.now();
        List<DetalleVenta> detalles = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Map.Entry<Integer, Integer> partida : cantidades.entrySet()) {
            Lote lote = loteRepository.findByIdForUpdate(partida.getKey())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Lote con id " + partida.getKey() + " no encontrado"));
            int cantidad = partida.getValue();
            if (lote.getFechaCaducidad().isBefore(hoy)) {
                throw new BusinessException("El lote " + lote.getCodigoLote() + " está vencido y no se puede vender");
            }
            if (lote.getStockActual() < cantidad) {
                throw new BusinessException("Stock insuficiente en el lote " + lote.getCodigoLote()
                        + ": disponible " + lote.getStockActual() + ", solicitado " + cantidad);
            }
            lote.setStockActual(lote.getStockActual() - cantidad);

            BigDecimal precio = lote.getMedicamento().getPrecio();
            BigDecimal subtotal = precio.multiply(BigDecimal.valueOf(cantidad));
            DetalleVenta detalle = new DetalleVenta();
            detalle.setLote(lote);
            detalle.setCantidad(cantidad);
            detalle.setPrecioUnitario(precio);
            detalle.setSubtotal(subtotal);
            detalles.add(detalle);
            total = total.add(subtotal);
        }

        Venta venta = new Venta();
        venta.setFechaHora(LocalDateTime.now());
        venta.setCliente(cliente);
        venta.setEmpleado(empleado);
        venta.setTotalVenta(total);
        ventaRepository.save(venta);
        for (DetalleVenta detalle : detalles) {
            detalle.setVenta(venta);
        }
        detalleRepository.saveAll(detalles);
        ventaRepository.flush();

        VentaResponse response = toResponse(venta, detalles);
        eventPublisher.publishEvent(new VentaRegistradaEvent(response,
                cliente != null ? cliente.getCorreo() : null));
        return response;
    }

    /** Cancela la venta: regresa las piezas a cada lote y elimina la venta con sus partidas. */
    @Transactional
    public void cancel(Integer id) {
        Venta venta = findEntity(id);
        List<DetalleVenta> detalles = detalleRepository.findByVentaIdVentaOrderByIdDetalle(id);
        for (DetalleVenta detalle : detalles) {
            Lote lote = loteRepository.findByIdForUpdate(detalle.getLote().getIdLote()).orElseThrow();
            lote.setStockActual(lote.getStockActual() + detalle.getCantidad());
        }
        detalleRepository.deleteAll(detalles);
        ventaRepository.delete(venta);
        ventaRepository.flush();
    }

    /** Datos del cliente para reenviar el ticket manualmente. */
    public String correoCliente(Integer idVenta) {
        Cliente cliente = findEntity(idVenta).getCliente();
        if (cliente == null || cliente.getCorreo() == null) {
            throw new BusinessException("La venta " + idVenta + " no tiene un cliente con correo registrado");
        }
        return cliente.getCorreo();
    }

    private Venta findEntity(Integer id) {
        return ventaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Venta con id " + id + " no encontrado"));
    }

    private VentaResponse toResponse(Venta venta) {
        return toResponse(venta, detalleRepository.findByVentaIdVentaOrderByIdDetalle(venta.getIdVenta()));
    }

    private VentaResponse toResponse(Venta venta, List<DetalleVenta> detalles) {
        Cliente cliente = venta.getCliente();
        Empleado empleado = venta.getEmpleado();
        return new VentaResponse(venta.getIdVenta(), venta.getFechaHora(), venta.getTotalVenta(),
                cliente != null ? cliente.getIdCliente() : null,
                cliente != null ? cliente.getNombreCompleto() : null,
                empleado.getIdEmpleado(), empleado.getNombre() + " " + empleado.getApellidos(),
                detalles.stream().map(this::toDetalleResponse).toList());
    }

    private DetalleVentaResponse toDetalleResponse(DetalleVenta detalle) {
        Lote lote = detalle.getLote();
        return new DetalleVentaResponse(detalle.getIdDetalle(), detalle.getVenta().getIdVenta(), lote.getIdLote(),
                lote.getCodigoLote(), lote.getMedicamento().getNombreProducto(), detalle.getCantidad(),
                detalle.getPrecioUnitario(), detalle.getSubtotal());
    }
}
