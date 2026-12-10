package com.equipo.farmacia.security;

import com.equipo.farmacia.entity.Usuario;
import com.equipo.farmacia.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Crea el primer administrador al arrancar si no hay ningún ADMIN activo.
 * Las credenciales vienen de ADMIN_USERNAME y ADMIN_PASSWORD; nunca se escriben en el código.
 */
@Component
public class AdminInicial implements ApplicationRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(AdminInicial.class);

    private final UsuarioRepository repository;
    private final PasswordEncoder encoder;
    private final String username;
    private final String password;

    public AdminInicial(UsuarioRepository repository, PasswordEncoder encoder,
                        @Value("${farmacia.admin.username:}") String username,
                        @Value("${farmacia.admin.password:}") String password) {
        this.repository = repository;
        this.encoder = encoder;
        this.username = username;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (repository.countByRolAndActivoTrue("ADMIN") > 0) {
            return;
        }
        if (username.isBlank() || password.length() < 8) {
            LOGGER.warn("No hay administradores; define ADMIN_USERNAME y ADMIN_PASSWORD (mínimo 8 caracteres)");
            return;
        }
        if (repository.existsByUsernameIgnoreCase(username)) {
            LOGGER.warn("El usuario {} existe pero no es ADMIN activo; no se modifica", username);
            return;
        }
        Usuario admin = new Usuario();
        admin.setUsername(username);
        admin.setPasswordHash(encoder.encode(password));
        admin.setRol("ADMIN");
        repository.save(admin);
        LOGGER.info("Administrador inicial {} creado", username);
    }
}
