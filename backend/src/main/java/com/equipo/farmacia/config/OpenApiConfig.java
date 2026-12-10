package com.equipo.farmacia.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    private static final String ESQUEMA = "bearerAuth";

    @Bean
    public OpenAPI farmaciaOpenApi() {
        return new OpenAPI()
                .components(new Components().addSecuritySchemes(ESQUEMA, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")
                        .description("Token obtenido en POST /api/auth/login")))
                .addSecurityItem(new SecurityRequirement().addList(ESQUEMA))
                .info(new Info()
                .title("API de gestión de farmacia")
                .description("Sistema de farmacia 7CM2: inventario por lote y caducidad, catálogo, proveedores, "
                        + "clientes, empleados y ventas. Incluye subida de archivos, tickets y reportes en PDF y envío de "
                        + "correos por Gmail SMTP. Para usarla: inicia sesión en POST /api/auth/login, copia el token y "
                        + "pégalo en el botón Authorize.")
                .version("3.0.0"));
    }
}
