package id.lumajang.tangguh.report;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Status laporan. Nilai JSON mengikuti label yang dipakai frontend
 * ("Menunggu", "Diproses", "Selesai", "Ditolak"), sedangkan di database
 * disimpan sebagai nama enum.
 */
public enum ReportStatus {
    MENUNGGU("Menunggu"),
    DIPROSES("Diproses"),
    SELESAI("Selesai"),
    DITOLAK("Ditolak");

    private final String label;

    ReportStatus(String label) {
        this.label = label;
    }

    @JsonValue
    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static ReportStatus fromJson(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String normalized = raw.trim().toLowerCase();
        for (ReportStatus status : values()) {
            if (status.label.toLowerCase().equals(normalized)
                    || status.name().toLowerCase().equals(normalized)) {
                return status;
            }
        }
        throw new IllegalArgumentException("Status laporan tidak dikenal: " + raw);
    }
}
