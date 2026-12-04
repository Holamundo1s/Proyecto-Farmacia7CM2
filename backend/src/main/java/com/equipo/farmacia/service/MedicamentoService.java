package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.MedicamentoRequest;
import com.equipo.farmacia.dto.MedicamentoResponse;
import com.equipo.farmacia.entity.Categoria;
import com.equipo.farmacia.entity.Medicamento;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.CategoriaRepository;
import com.equipo.farmacia.repository.MedicamentoRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class MedicamentoService {

    private final MedicamentoRepository repository;
    private final CategoriaRepository categoriaRepository;

    public MedicamentoService(MedicamentoRepository repository, CategoriaRepository categoriaRepository) {
        this.repository = repository;
        this.categoriaRepository = categoriaRepository;
    }

    public List<MedicamentoResponse> findAll() {
        return repository.findAll(Sort.by("idMedicamento")).stream().map(this::toResponse).toList();
    }

    public MedicamentoResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    @Transactional
    public MedicamentoResponse create(MedicamentoRequest request) {
        Medicamento entity = new Medicamento();
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    @Transactional
    public MedicamentoResponse update(Integer id, MedicamentoRequest request) {
        Medicamento entity = findEntity(id);
        applyRequest(entity, request);
        return toResponse(repository.saveAndFlush(entity));
    }

    /** Devuelve 409 (restricción de BD) si el medicamento ya tiene lotes registrados. */
    @Transactional
    public void delete(Integer id) {
        repository.delete(findEntity(id));
        repository.flush();
    }

    Medicamento findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Medicamento con id " + id + " no encontrado"));
    }

    private void applyRequest(Medicamento entity, MedicamentoRequest request) {
        Categoria categoria = categoriaRepository.findById(request.idCategoria())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Categoria con id " + request.idCategoria() + " no encontrado"));
        entity.setNombreProducto(request.nombreProducto().strip());
        entity.setPresentacion(request.presentacion().strip());
        entity.setPrecio(request.precio());
        entity.setCategoria(categoria);
    }

    private MedicamentoResponse toResponse(Medicamento entity) {
        Categoria categoria = entity.getCategoria();
        return new MedicamentoResponse(entity.getIdMedicamento(), entity.getNombreProducto(),
                entity.getPresentacion(), entity.getPrecio(), categoria.getIdCategoria(),
                categoria.getNombreCategoria());
    }
}
