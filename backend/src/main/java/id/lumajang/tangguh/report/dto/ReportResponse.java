package id.lumajang.tangguh.report.dto;

import id.lumajang.tangguh.report.ReportStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ReportResponse(
        Long id,
        String ticket,
        String title,
        String category,
        String kecamatan,
        String description,
        LocalDate date,
        String timeLabel,
        Double lat,
        Double lng,
        ReportStatus status,
        String note,
        String photoUrl,
        String reporterName,
        String reporterEmail,
        Instant createdAt,
        Instant updatedAt,
        List<TimelineItem> timeline
) {
}
