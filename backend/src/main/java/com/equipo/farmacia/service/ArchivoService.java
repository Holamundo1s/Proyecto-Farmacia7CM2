package com.equipo.farmacia.service;

import com.equipo.farmacia.dto.ArchivoResponse;
import com.equipo.farmacia.entity.Archivo;
import com.equipo.farmacia.exception.BusinessException;
import com.equipo.farmacia.exception.ResourceNotFoundException;
import com.equipo.farmacia.repository.ArchivoRepository;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/**
 * Gestión de archivos: valida tipo y tamaño, limpia el nombre, calcula la huella SHA-256
 * y guarda el contenido en la base de datos para recuperarlo después.
 */
@Service
@Transactional(readOnly = true)
public class ArchivoService {

    /** Extensiones permitidas y su tipo MIME. */
    private static final Map<String, String> TIPOS = Map.of(
            "pdf", "application/pdf",
            "png", "image/png",
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "webp", "image/webp",
            "txt", "text/plain");

    private final ArchivoRepository repository;
    private final MedicamentoService medicamentoService;

    public ArchivoService(ArchivoRepository repository, MedicamentoService medicamentoService) {
        this.repository = repository;
        this.medicamentoService = medicamentoService;
    }

    public List<ArchivoResponse> findAll() {
        return repository.findAllMetadata().stream().map(this::withUrl).toList();
    }

    public ArchivoResponse findById(Integer id) {
        return toResponse(findEntity(id));
    }

    public Archivo download(Integer id) {
        return findEntity(id);
    }

    @Transactional
    public ArchivoResponse upload(MultipartFile file, Integer idMedicamento) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("El archivo está vacío");
        }
        String nombre = limpiarNombre(file.getOriginalFilename());
        String extension = StringUtils.getFilenameExtension(nombre);
        String tipo = extension == null ? null : TIPOS.get(extension.toLowerCase(Locale.ROOT));
        if (tipo == null) {
            throw new BusinessException("Tipo de archivo no permitido. Usa: pdf, png, jpg, jpeg, webp o txt");
        }
        byte[] datos;
        try {
            datos = file.getBytes();
        } catch (IOException exception) {
            throw new UncheckedIOException("No se pudo leer el archivo", exception);
        }

        Archivo archivo = new Archivo();
        archivo.setNombreOriginal(nombre);
        archivo.setTipoContenido(tipo);
        archivo.setTamanoBytes((long) datos.length);
        archivo.setSha256(sha256(datos));
        archivo.setDatos(datos);
        archivo.setFechaSubida(LocalDateTime.now());
        if (idMedicamento != null) {
            archivo.setMedicamento(medicamentoService.findEntity(idMedicamento));
        }
        return toResponse(repository.saveAndFlush(archivo));
    }

    @Transactional
    public void delete(Integer id) {
        repository.delete(findEntity(id));
        repository.flush();
    }

    private Archivo findEntity(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Archivo con id " + id + " no encontrado"));
    }

    /** Quita rutas y caracteres raros para evitar nombres peligrosos. */
    private String limpiarNombre(String original) {
        String nombre = StringUtils.getFilename(original == null ? "" : original.replace('\\', '/'));
        nombre = nombre == null ? "" : nombre.replaceAll("[^A-Za-z0-9._-]", "_");
        if (nombre.isBlank() || nombre.startsWith(".")) {
            throw new BusinessException("El nombre del archivo no es válido");
        }
        return nombre.length() > 255 ? nombre.substring(nombre.length() - 255) : nombre;
    }

    private String sha256(byte[] datos) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(datos));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private ArchivoResponse toResponse(Archivo a) {
        return withUrl(new ArchivoResponse(a.getIdArchivo(), a.getNombreOriginal(), a.getTipoContenido(),
                a.getTamanoBytes(), a.getSha256(), a.getFechaSubida(),
                a.getMedicamento() != null ? a.getMedicamento().getIdMedicamento() : null, null));
    }

    private ArchivoResponse withUrl(ArchivoResponse a) {
        String url = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/archivos/{id}/descarga").buildAndExpand(a.idArchivo()).toUriString();
        return new ArchivoResponse(a.idArchivo(), a.nombreOriginal(), a.tipoContenido(), a.tamanoBytes(),
                a.sha256(), a.fechaSubida(), a.idMedicamento(), url);
    }
}
