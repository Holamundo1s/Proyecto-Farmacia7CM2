package com.equipo.farmacia.repository;

import com.equipo.farmacia.entity.Lote;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LoteRepository extends JpaRepository<Lote, Integer> {

    /** Bloquea la fila del lote (SELECT ... FOR UPDATE) para evitar ventas concurrentes del mismo stock. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from Lote l where l.idLote = :id")
    Optional<Lote> findByIdForUpdate(@Param("id") Integer id);

    /** Lotes con existencias que caducan entre hoy y la fecha límite, ordenados por caducidad (FEFO). */
    @Query("""
            select l from Lote l
            where l.stockActual > 0 and l.fechaCaducidad >= :hoy and l.fechaCaducidad <= :limite
            order by l.fechaCaducidad, l.idLote""")
    List<Lote> findPorCaducar(@Param("hoy") LocalDate hoy, @Param("limite") LocalDate limite);

    /** Lotes vencidos que todavía tienen existencias (merma). */
    @Query("""
            select l from Lote l
            where l.stockActual > 0 and l.fechaCaducidad < :hoy
            order by l.fechaCaducidad, l.idLote""")
    List<Lote> findVencidosConStock(@Param("hoy") LocalDate hoy);
}
