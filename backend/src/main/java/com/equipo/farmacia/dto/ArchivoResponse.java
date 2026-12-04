package com.equipo.farmacia.dto;

import java.time.LocalDateTime;

public record ArchivoResponse(Integer idArchivo, String nombreOriginal, String tipoContenido, Long tamanoBytes,
                              String sha256, LocalDateTime fechaSubida, Integer idMedicamento,
                              String urlDescarga) {
}
