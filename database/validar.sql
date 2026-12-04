-- Ejecutar inmediatamente después de farmacia.sql con psql -v ON_ERROR_STOP=1.
SELECT 'categoria' AS tabla, COUNT(*) AS registros FROM categoria
UNION ALL SELECT 'proveedor', COUNT(*) FROM proveedor
UNION ALL SELECT 'empleado', COUNT(*) FROM empleado
UNION ALL SELECT 'cliente', COUNT(*) FROM cliente
UNION ALL SELECT 'medicamento', COUNT(*) FROM medicamento
UNION ALL SELECT 'lote', COUNT(*) FROM lote
UNION ALL SELECT 'venta', COUNT(*) FROM venta
UNION ALL SELECT 'detalle_venta', COUNT(*) FROM detalle_venta
UNION ALL SELECT 'archivo', COUNT(*) FROM archivo;

SELECT v.id_venta, v.total_venta, SUM(d.subtotal) AS suma_detalles
FROM venta v JOIN detalle_venta d USING (id_venta)
GROUP BY v.id_venta ORDER BY v.id_venta;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM detalle_venta WHERE subtotal <> cantidad * precio_unitario) THEN
        RAISE EXCEPTION 'Hay subtotales incorrectos';
    END IF;
    IF EXISTS (
        SELECT 1 FROM venta v LEFT JOIN detalle_venta d USING (id_venta)
        GROUP BY v.id_venta, v.total_venta
        HAVING COUNT(d.id_detalle) = 0 OR v.total_venta <> COALESCE(SUM(d.subtotal), 0)
    ) THEN
        RAISE EXCEPTION 'Hay ventas sin partidas o con totales incorrectos';
    END IF;
    IF EXISTS (
        SELECT 1 FROM detalle_venta d JOIN venta v USING (id_venta)
        JOIN lote l USING (id_lote)
        WHERE v.fecha_hora::date < l.fecha_ingreso OR v.fecha_hora::date > l.fecha_caducidad
    ) THEN
        RAISE EXCEPTION 'Hay ventas fuera de la vigencia de su lote';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM venta WHERE id_cliente IS NULL) THEN
        RAISE EXCEPTION 'Falta el caso de venta sin cliente';
    END IF;
    RAISE NOTICE 'Subtotales, totales, vigencias y venta sin cliente correctos';
END $$;
