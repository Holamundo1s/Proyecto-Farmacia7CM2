package com.equipo.farmacia;

import java.util.TimeZone;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class FarmaciaApplication {

    /** Zona de la farmacia; los servidores en la nube corren en UTC y las ventas saldrían con 6 horas de más. */
    static final String ZONA = "America/Mexico_City";

    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone(System.getenv().getOrDefault("APP_TIMEZONE", ZONA)));
        SpringApplication.run(FarmaciaApplication.class, args);
    }
}
