package id.lumajang.tangguh.report.dto;

import java.util.Map;

public record ReportStatsResponse(
        long total,
        Map<String, Long> byStatus,
        Map<String, Long> byCategory,
        Map<String, Long> byKecamatan
) {
}
