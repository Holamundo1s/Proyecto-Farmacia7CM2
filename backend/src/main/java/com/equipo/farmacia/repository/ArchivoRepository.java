package com.equipo.farmacia.repository;

import com.equipo.farmacia.dto.ArchivoResponse;
import com.equipo.farmacia.entity.Archivo;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ArchivoRepository extends JpaRepository<Archivo, Integer> {

    /** Lista solo los metadatos, sin cargar el contenido binario. */
    @Query("""
            select new com.equipo.farmacia.dto.ArchivoResponse(a.idArchivo, a.nombreOriginal, a.tipoContenido,
                   a.tamanoBytes, a.sha256, a.fechaSubida, m.idMedicamento, null)
            from Archivo a left join a.medicamento m
            order by a.idArchivo""")
    List<ArchivoResponse> findAllMetadata();
}
