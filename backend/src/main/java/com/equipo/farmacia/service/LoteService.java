package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.LoteRequest;
import com.equipo.farmacia.dto.LoteResponse;
import com.equipo.farmacia.entity.Lote;
import com.equipo.farmacia.entity.Proveedor;
import com.equipo.farmacia.exception.BusinessException;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.LoteRepository;
import com.equipo.farmacia.repository.ProveedorRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class LoteService {

    private final LoteRepository repository;
    private final MedicamentoService medicamentoService;
    private final ProveedorRepository proveedorRepository;

    public LoteService(LoteRepository repository, MedicamentoService medicamentoService,
                       ProveedorRepository proveedorRepository) {
        this.repository = repository;
        this.medicamentoService = medicamentoService;
        this.proveedorRepository = proveedorRepository;
    }

    public List<LoteResponse> findAll() {
        return repository.findAll(Sort.by("idLote")).stream().map(this::toResponse).toList();
    }

    public LoteResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    /** Alerta de caducidad: lotes con existencias que vencen en los próximos días (orden FEFO). */
    public List<LoteResponse> findPorCaducar(int dias) {
        LocalDate hoy = LocalDate.now();
        return repository.findPorCaducar(hoy, hoy.plusDays(dias)).stream().map(this::toResponse).toList();
    }

    public List<LoteResponse> findVencidos() {
        return repository.findVencidosConStock(LocalDate.now()).stream().map(this::toResponse).toList();
    }

    @Transactional
    public LoteResponse create(LoteRequest request) {
        Lote entity = new Lote();
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public LoteResponse update(Integer id, LoteRequest request) {
        Lote entity = findEntity(id);
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    /** Devuelve 409 si el lote ya aparece en alguna venta. */
    @Transactional
    public void delete(Integer id) {
        repository.delete(findEntity(id));
        repository.flush();
    }

    private Lote findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Lote con id " + id + " no encontrado"));
    }

    private void applyRequest(Lote entity, LoteRequest request) {
        LocalDate ingreso = request.fechaIngreso() != null ? request.fechaIngreso() : LocalDate.now();
        if (request.fechaCaducidad().isBefore(ingreso)) {
            throw new BusinessException("La fecha de caducidad no puede ser anterior a la fecha de ingreso");
        }
        Proveedor proveedor = proveedorRepository.findById(request.idProveedor())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Proveedor con id " + request.idProveedor() + " no encontrado"));
        entity.setCodigoLote(request.codigoLote().strip());
        entity.setMedicamento(medicamentoService.findEntity(request.idMedicamento()));
        entity.setProveedor(proveedor);
        entity.setStockActual(request.stockActual());
        entity.setFechaIngreso(ingreso);
        entity.setFechaCaducidad(request.fechaCaducidad());
    }

    LoteResponse toResponse(Lote entity) {
        return new LoteResponse(entity.getIdLote(), entity.getCodigoLote(),
                entity.getMedicamento().getIdMedicamento(), entity.getMedicamento().getNombreProducto(),
                entity.getProveedor().getIdProveedor(), entity.getProveedor().getNombreEmpresa(),
                entity.getStockActual(), entity.getFechaIngreso(), entity.getFechaCaducidad(), estado(entity));
    }

    /** VENCIDO, POR_CADUCAR (30 días o menos), AGOTADO o VIGENTE. */
    private String estado(Lote lote) {
        LocalDate hoy = LocalDate.now();
        if (lote.getFechaCaducidad().isBefore(hoy)) {
            return "VENCIDO";
        }
        if (lote.getStockActual() == 0) {
            return "AGOTADO";
        }
        if (!lote.getFechaCaducidad().isAfter(hoy.plusDays(30))) {
            return "POR_CADUCAR";
        }
        return "VIGENTE";
    }
}
