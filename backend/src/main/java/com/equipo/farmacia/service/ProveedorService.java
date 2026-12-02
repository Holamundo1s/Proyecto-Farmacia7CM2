package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.ProveedorRequest;
import com.equipo.farmacia.dto.ProveedorResponse;
import com.equipo.farmacia.entity.Proveedor;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.ProveedorRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProveedorService {

    private final ProveedorRepository repository;

    public ProveedorService(ProveedorRepository repository) {
        this.repository = repository;
    }

    public List<ProveedorResponse> findAll() {
        return repository.findAll(Sort.by("idProveedor"))
                .stream().map(this::toResponse).toList();
    }

    public ProveedorResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    @Transactional
    public ProveedorResponse create(ProveedorRequest request) {
        Proveedor entity = new Proveedor();
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public ProveedorResponse update(Integer id, ProveedorRequest request) {
        Proveedor entity = findEntity(id);
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public void delete(Integer id) {
        repository.delete(findEntity(id));
        repository.flush();
    }

    private Proveedor findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Proveedor con id " + id + " no encontrado"));
    }

    private void applyRequest(Proveedor entity, ProveedorRequest request) {
        entity.setNombreEmpresa(request.nombreEmpresa().strip());
        entity.setTelefono(normalizeOptional(request.telefono()));
        entity.setCorreo(normalizeOptional(request.correo()));
    }

    private String normalizeOptional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private ProveedorResponse toResponse(Proveedor entity) {
        return new ProveedorResponse(entity.getIdProveedor(), entity.getNombreEmpresa(), entity.getTelefono(), entity.getCorreo());
    }
}
