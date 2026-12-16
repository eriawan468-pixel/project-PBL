package id.lumajang.tangguh.report.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CreateReportRequest(

        @NotBlank(message = "Judul laporan wajib diisi")
        @Size(max = 150, message = "Judul laporan maksimal 150 karakter")
        String title,

        @NotBlank(message = "Kategori wajib diisi")
        @Size(max = 60, message = "Kategori maksimal 60 karakter")
        String category,

        @NotBlank(message = "Kecamatan wajib diisi")
        @Size(max = 60, message = "Kecamatan maksimal 60 karakter")
        String kecamatan,

        @NotBlank(message = "Deskripsi wajib diisi")
        String description,

        @NotNull(message = "Tanggal kejadian wajib diisi")
        LocalDate date,

        @NotNull(message = "Latitude wajib diisi")
        @DecimalMin(value = "-90.0", message = "Latitude minimal -90")
        @DecimalMax(value = "90.0", message = "Latitude maksimal 90")
        Double lat,

        @NotNull(message = "Longitude wajib diisi")
        @DecimalMin(value = "-180.0", message = "Longitude minimal -180")
        @DecimalMax(value = "180.0", message = "Longitude maksimal 180")
        Double lng,

        String photoUrl,

        @Size(max = 120, message = "Nama pelapor maksimal 120 karakter")
        String reporterName,

        @Size(max = 160, message = "Email pelapor maksimal 160 karakter")
        String reporterEmail
) {
}
