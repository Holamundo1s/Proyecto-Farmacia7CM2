package com.equipo.farmacia.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI farmaciaOpenApi() {
        return new OpenAPI().info(new Info()
                .title("API de gestión de farmacia")
                .description("Sistema de farmacia 7CM2: inventario por lote y caducidad, catálogo, proveedores, "
                        + "clientes, empleados y ventas. Incluye subida de archivos y envío de correos por Gmail SMTP.")
                .version("2.0.0"));
    }
}
