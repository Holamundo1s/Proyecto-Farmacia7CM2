package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.ClienteRequest;
import com.equipo.farmacia.dto.ClienteResponse;
import com.equipo.farmacia.entity.Cliente;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.ClienteRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ClienteService {

    private final ClienteRepository repository;

    public ClienteService(ClienteRepository repository) {
        this.repository = repository;
    }

    public List<ClienteResponse> findAll() {
        return repository.findAll(Sort.by("idCliente")).stream().map(this::toResponse).toList();
    }

    public ClienteResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    @Transactional
    public ClienteResponse create(ClienteRequest request) {
        Cliente entity = new Cliente();
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public ClienteResponse update(Integer id, ClienteRequest request) {
        Cliente entity = findEntity(id);
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    /** Las ventas del cliente se conservan con id_cliente en NULL (ON DELETE SET NULL). */
    @Transactional
    public void delete(Integer id) {
        repository.delete(findEntity(id));
        repository.flush();
    }

    private Cliente findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente con id " + id + " no encontrado"));
    }

    private void applyRequest(Cliente entity, ClienteRequest request) {
        entity.setNombreCompleto(request.nombreCompleto().strip());
        entity.setRfc(normalizeOptional(request.rfc()));
        entity.setCorreo(normalizeOptional(request.correo()));
    }

    private String normalizeOptional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private ClienteResponse toResponse(Cliente entity) {
        return new ClienteResponse(entity.getIdCliente(), entity.getNombreCompleto(), entity.getRfc(),
                entity.getCorreo());
    }
}
