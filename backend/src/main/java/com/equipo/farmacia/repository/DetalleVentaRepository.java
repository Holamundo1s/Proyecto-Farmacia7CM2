package com.equipo.farmacia.repository;

import com.equipo.farmacia.entity.DetalleVenta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DetalleVentaRepository extends JpaRepository<DetalleVenta, Integer> {

    List<DetalleVenta> findByVentaIdVentaOrderByIdDetalle(Integer idVenta);
}
