package id.lumajang.tangguh.report.dto;

import id.lumajang.tangguh.report.ReportStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateStatusRequest(

        @NotNull(message = "Status wajib diisi")
        ReportStatus status,

        String note
) {
}
