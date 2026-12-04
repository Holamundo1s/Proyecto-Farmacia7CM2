package com.equipo.farmacia.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Habilita @Async para enviar correos sin bloquear la respuesta del API. */
@Configuration
@EnableAsync
public class AsyncConfig {
}
