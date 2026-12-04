package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.EmpleadoRequest;
import com.equipo.farmacia.dto.EmpleadoResponse;
import com.equipo.farmacia.entity.Empleado;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.EmpleadoRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class EmpleadoService {

    private final EmpleadoRepository repository;

    public EmpleadoService(EmpleadoRepository repository) {
        this.repository = repository;
    }

    public List<EmpleadoResponse> findAll(boolean soloActivos) {
        return repository.findAll(Sort.by("idEmpleado")).stream()
                .filter(e -> !soloActivos || Boolean.TRUE.equals(e.getActivo()))
                .map(this::toResponse).toList();
    }

    public EmpleadoResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    @Transactional
    public EmpleadoResponse create(EmpleadoRequest request) {
        Empleado entity = new Empleado();
        applyRequest(entity, request);
        entity.setActivo(true);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public EmpleadoResponse update(Integer id, EmpleadoRequest request) {
        Empleado entity = findEntity(id);
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    /** Borrado lógico: el empleado se marca inactivo para conservar el historial de ventas. */
    @Transactional
    public void delete(Integer id) {
        Empleado entity = findEntity(id);
        entity.setActivo(false);
        repository.saveAndFlush(entity);
    }

    @Transactional
    public EmpleadoResponse reactivar(Integer id) {
        Empleado entity = findEntity(id);
        entity.setActivo(true);
        return toResponse(repository.saveAndFlush(entity));
    }

    private Empleado findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empleado con id " + id + " no encontrado"));
    }

    private void applyRequest(Empleado entity, EmpleadoRequest request) {
        entity.setNombre(request.nombre().strip());
        entity.setApellidos(request.apellidos().strip());
        entity.setPuesto(request.puesto().strip());
        entity.setRfc(request.rfc().strip());
        entity.setTelefono(request.telefono() == null || request.telefono().isBlank()
                ? null : request.telefono().strip());
    }

    private EmpleadoResponse toResponse(Empleado entity) {
        return new EmpleadoResponse(entity.getIdEmpleado(), entity.getNombre(), entity.getApellidos(),
                entity.getPuesto(), entity.getRfc(), entity.getTelefono(), entity.getActivo());
    }
}
