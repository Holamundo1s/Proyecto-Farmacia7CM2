package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.CategoriaRequest;
import com.equipo.farmacia.dto.CategoriaResponse;
import com.equipo.farmacia.entity.Categoria;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.CategoriaRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class CategoriaService {

    private final CategoriaRepository repository;

    public CategoriaService(CategoriaRepository repository) {
        this.repository = repository;
    }

    public List<CategoriaResponse> findAll() {
        return repository.findAll(Sort.by("idCategoria"))
                .stream().map(this::toResponse).toList();
    }

    public CategoriaResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    @Transactional
    public CategoriaResponse create(CategoriaRequest request) {
        Categoria entity = new Categoria();
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public CategoriaResponse update(Integer id, CategoriaRequest request) {
        Categoria entity = findEntity(id);
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public void delete(Integer id) {
        repository.delete(findEntity(id));
        repository.flush();
    }

    private Categoria findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoria con id " + id + " no encontrado"));
    }

    private void applyRequest(Categoria entity, CategoriaRequest request) {
        entity.setNombreCategoria(request.nombreCategoria().strip());
        entity.setDescripcion(normalizeOptional(request.descripcion()));
    }

    private String normalizeOptional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private CategoriaResponse toResponse(Categoria entity) {
        return new CategoriaResponse(entity.getIdCategoria(), entity.getNombreCategoria(), entity.getDescripcion());
    }
}
