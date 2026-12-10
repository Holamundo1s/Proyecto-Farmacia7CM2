package com.equipo.farmacia.repository;

import com.equipo.farmacia.entity.Usuario;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {

    Optional<Usuario> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmpleadoIdEmpleado(Integer idEmpleado);

    long countByRolAndActivoTrue(String rol);
}
