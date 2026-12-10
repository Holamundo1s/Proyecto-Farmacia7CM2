package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.UsuarioRequest;
import com.equipo.farmacia.dto.UsuarioResponse;
import com.equipo.farmacia.entity.Empleado;
import com.equipo.farmacia.entity.Usuario;
import com.equipo.farmacia.exception.BusinessException;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.EmpleadoRepository;
import com.equipo.farmacia.repository.UsuarioRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class UsuarioService {

    private static final int MIN_PASSWORD = 8;

    private final UsuarioRepository repository;
    private final EmpleadoRepository empleadoRepository;
    private final PasswordEncoder encoder;

    public UsuarioService(UsuarioRepository repository, EmpleadoRepository empleadoRepository,
                          PasswordEncoder encoder) {
        this.repository = repository;
        this.empleadoRepository = empleadoRepository;
        this.encoder = encoder;
    }

    public List<UsuarioResponse> findAll() {
        return repository.findAll(Sort.by("idUsuario")).stream().map(this::toResponse).toList();
    }

    public UsuarioResponse findById(Integer id) {
        return toResponse(get(id));
    }

    public UsuarioResponse findByUsername(String username) {
        return repository.findByUsernameIgnoreCase(username).map(this::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario " + username + " no encontrado"));
    }

    @Transactional
    public UsuarioResponse create(UsuarioRequest request) {
        if (repository.existsByUsernameIgnoreCase(request.username())) {
            throw new BusinessException("El usuario " + request.username() + " ya existe");
        }
        validarPassword(request.password(), true);
        Usuario usuario = new Usuario();
        usuario.setUsername(request.username().trim());
        usuario.setPasswordHash(encoder.encode(request.password()));
        usuario.setRol(request.rol());
        usuario.setEmpleado(empleado(request.idEmpleado(), null));
        usuario.setActivo(request.activo() == null || request.activo());
        return toResponse(repository.save(usuario));
    }

    @Transactional
    public UsuarioResponse update(Integer id, UsuarioRequest request, String solicitante) {
        Usuario usuario = get(id);
        boolean esMismo = usuario.getUsername().equalsIgnoreCase(solicitante);
        boolean quedaInactivo = request.activo() != null && !request.activo();
        if (esMismo && (quedaInactivo || !"ADMIN".equals(request.rol()))) {
            throw new BusinessException("No puedes desactivar tu propia cuenta ni quitarte el rol ADMIN");
        }
        if (!usuario.getUsername().equalsIgnoreCase(request.username())
                && repository.existsByUsernameIgnoreCase(request.username())) {
            throw new BusinessException("El usuario " + request.username() + " ya existe");
        }
        usuario.setUsername(request.username().trim());
        if (request.password() != null && !request.password().isBlank()) {
            validarPassword(request.password(), true);
            usuario.setPasswordHash(encoder.encode(request.password()));
        }
        usuario.setRol(request.rol());
        usuario.setEmpleado(empleado(request.idEmpleado(), usuario));
        if (request.activo() != null) {
            usuario.setActivo(request.activo());
        }
        return toResponse(usuario);
    }

    @Transactional
    public void delete(Integer id, String solicitante) {
        Usuario usuario = get(id);
        if (usuario.getUsername().equalsIgnoreCase(solicitante)) {
            throw new BusinessException("No puedes eliminar tu propia cuenta");
        }
        repository.delete(usuario);
    }

    private Usuario get(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario con id " + id + " no encontrado"));
    }

    private Empleado empleado(Integer idEmpleado, Usuario actual) {
        if (idEmpleado == null) {
            return null;
        }
        Empleado empleado = empleadoRepository.findById(idEmpleado)
                .orElseThrow(() -> new ResourceNotFoundException("Empleado con id " + idEmpleado + " no encontrado"));
        boolean yaEsSuyo = actual != null && actual.getEmpleado() != null
                && idEmpleado.equals(actual.getEmpleado().getIdEmpleado());
        if (!yaEsSuyo && repository.existsByEmpleadoIdEmpleado(idEmpleado)) {
            throw new BusinessException("El empleado " + idEmpleado + " ya tiene una cuenta");
        }
        return empleado;
    }

    private void validarPassword(String password, boolean requerida) {
        if (password == null || password.isBlank()) {
            if (requerida) {
                throw new BusinessException("La contraseña es obligatoria");
            }
            return;
        }
        if (password.length() < MIN_PASSWORD || !password.matches(".*[A-Za-z].*") || !password.matches(".*\\d.*")) {
            throw new BusinessException("La contraseña debe tener al menos 8 caracteres, con letras y números");
        }
    }

    UsuarioResponse toResponse(Usuario usuario) {
        Empleado empleado = usuario.getEmpleado();
        return new UsuarioResponse(usuario.getIdUsuario(), usuario.getUsername(), usuario.getRol(),
                empleado == null ? null : empleado.getIdEmpleado(),
                empleado == null ? null : empleado.getNombre() + " " + empleado.getApellidos(),
                usuario.getActivo(), usuario.getFechaCreacion());
    }
}
