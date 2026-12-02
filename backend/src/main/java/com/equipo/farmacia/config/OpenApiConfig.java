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
                .description("Base del proyecto. Administración de categorías y proveedores.")
                .version("1.0.0"));
    }
}
