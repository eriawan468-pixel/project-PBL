package id.lumajang.tangguh.report;

import id.lumajang.tangguh.common.TanggalUtil;
import id.lumajang.tangguh.report.dto.CreateReportRequest;
import id.lumajang.tangguh.report.dto.ReportResponse;
import id.lumajang.tangguh.report.dto.ReportStatsResponse;
import id.lumajang.tangguh.report.dto.TimelineItem;
import id.lumajang.tangguh.report.dto.UpdateStatusRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class ReportService {

    private static final DateTimeFormatter TICKET_DATE = DateTimeFormatter.BASIC_ISO_DATE;

    private final ReportRepository repository;

    public ReportService(ReportRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<ReportResponse> findAll(String status, String category, String kecamatan, String keyword) {
        ReportStatus statusFilter = parseStatusFilter(status);
        String categoryFilter = normalize(category);
        String kecamatanFilter = normalize(kecamatan);
        String keywordFilter = normalize(keyword);

        return repository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .filter(report -> statusFilter == null || report.getStatus() == statusFilter)
                .filter(report -> categoryFilter == null
                        || categoryFilter.equals(normalize(report.getCategory())))
                .filter(report -> kecamatanFilter == null
                        || kecamatanFilter.equals(normalize(report.getKecamatan())))
                .filter(report -> keywordFilter == null || matchesKeyword(report, keywordFilter))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReportResponse findByTicket(String ticket) {
        return toResponse(requireByTicket(ticket));
    }

    @Transactional(readOnly = true)
    public ReportResponse findById(Long id) {
        return toResponse(repository.findById(id)
                .orElseThrow(() -> ReportNotFoundException.byId(id)));
    }

    @Transactional
    public ReportResponse create(CreateReportRequest request) {
        Report report = new Report();
        report.setTicket(generateTicket());
        report.setTitle(request.title().trim());
        report.setCategory(request.category().trim());
        report.setKecamatan(request.kecamatan().trim());
        report.setDescription(request.description().trim());
        report.setDate(request.date());
        report.setTimeLabel(TanggalUtil.format(request.date()));
        report.setLat(request.lat());
        report.setLng(request.lng());
        report.setStatus(ReportStatus.MENUNGGU);
        report.setPhotoUrl(trimToNull(request.photoUrl()));
        report.setReporterName(trimToNull(request.reporterName()));
        report.setReporterEmail(trimToNull(request.reporterEmail()));

        return toResponse(repository.saveAndFlush(report));
    }

    @Transactional
    public ReportResponse updateStatus(String ticket, UpdateStatusRequest request) {
        Report report = requireByTicket(ticket);
        report.setStatus(request.status());
        report.setNote(trimToNull(request.note()));
        return toResponse(repository.saveAndFlush(report));
    }

    @Transactional
    public void deleteByTicket(String ticket) {
        repository.delete(requireByTicket(ticket));
    }

    @Transactional
    public void deleteById(Long id) {
        Report report = repository.findById(id)
                .orElseThrow(() -> ReportNotFoundException.byId(id));
        repository.delete(report);
    }

    @Transactional(readOnly = true)
    public ReportStatsResponse stats() {
        List<Report> reports = repository.findAll();

        long total = reports.size();

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (ReportStatus status : ReportStatus.values()) {
            byStatus.put(status.getLabel(),
                    reports.stream().filter(report -> report.getStatus() == status).count());
        }

        Map<String, Long> byCategory = new LinkedHashMap<>();
        reports.stream()
                .map(Report::getCategory)
                .filter(value -> value != null && !value.isBlank())
                .sorted()
                .forEach(category -> byCategory.merge(category, 1L, Long::sum));

        Map<String, Long> byKecamatan = new LinkedHashMap<>();
        reports.stream()
                .map(Report::getKecamatan)
                .filter(value -> value != null && !value.isBlank())
                .sorted()
                .forEach(kecamatan -> byKecamatan.merge(kecamatan, 1L, Long::sum));

        return new ReportStatsResponse(total, byStatus, byCategory, byKecamatan);
    }

    private Report requireByTicket(String ticket) {
        String cleanTicket = normalize(ticket);
        if (cleanTicket == null) {
            throw new ReportNotFoundException("Nomor tiket laporan tidak boleh kosong.");
        }
        return repository.findByTicketIgnoreCase(cleanTicket)
                .orElseThrow(() -> ReportNotFoundException.byTicket(ticket));
    }

    private ReportResponse toResponse(Report report) {
        return new ReportResponse(
                report.getId(),
                report.getTicket(),
                report.getTitle(),
                report.getCategory(),
                report.getKecamatan(),
                report.getDescription(),
                report.getDate(),
                report.getTimeLabel(),
                report.getLat(),
                report.getLng(),
                report.getStatus(),
                report.getNote(),
                report.getPhotoUrl(),
                report.getReporterName(),
                report.getReporterEmail(),
                report.getCreatedAt(),
                report.getUpdatedAt(),
                buildTimeline(report)
        );
    }

    private List<TimelineItem> buildTimeline(Report report) {
        String baseDate = report.getTimeLabel();
        if (baseDate == null || baseDate.isBlank()) {
            baseDate = TanggalUtil.format(report.getDate());
        }

        ReportStatus status = report.getStatus() == null ? ReportStatus.MENUNGGU : report.getStatus();

        return switch (status) {
            case DIPROSES -> List.of(
                    new TimelineItem("Laporan diterima", baseDate, "done"),
                    new TimelineItem("Terverifikasi petugas", "Sudah diverifikasi", "done"),
                    new TimelineItem("Sedang diproses",
                            report.getNote() != null ? report.getNote() : "Tim lapangan menuju lokasi", "active"),
                    new TimelineItem("Selesai", "", "pending")
            );
            case SELESAI -> List.of(
                    new TimelineItem("Laporan diterima", baseDate, "done"),
                    new TimelineItem("Terverifikasi petugas", "Sudah diverifikasi", "done"),
                    new TimelineItem("Sedang diproses", "Penanganan selesai", "done"),
                    new TimelineItem("Selesai",
                            report.getNote() != null ? report.getNote() : "Kasus ditutup", "done")
            );
            case DITOLAK -> List.of(
                    new TimelineItem("Laporan diterima", baseDate, "done"),
                    new TimelineItem("Ditolak petugas",
                            report.getNote() != null ? report.getNote() : "Laporan ditolak", "active")
            );
            case MENUNGGU -> List.of(
                    new TimelineItem("Laporan diterima", baseDate, "done"),
                    new TimelineItem("Terverifikasi petugas", "Menunggu pemeriksaan", "pending"),
                    new TimelineItem("Sedang diproses", "", "pending"),
                    new TimelineItem("Selesai", "", "pending")
            );
        };
    }

    private ReportStatus parseStatusFilter(String status) {
        if (status == null || status.isBlank()) {
            return null;
        }
        try {
            return ReportStatus.fromJson(status);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException(
                    "Filter status tidak valid. Gunakan: Menunggu, Diproses, Selesai, atau Ditolak.");
        }
    }

    private boolean matchesKeyword(Report report, String keyword) {
        return containsIgnoreCase(report.getTicket(), keyword)
                || containsIgnoreCase(report.getTitle(), keyword)
                || containsIgnoreCase(report.getDescription(), keyword)
                || containsIgnoreCase(report.getReporterName(), keyword);
    }

    private boolean containsIgnoreCase(String value, String keyword) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(keyword);
    }

    private String generateTicket() {
        String datePart = TICKET_DATE.format(LocalDate.now());
        for (int attempt = 0; attempt < 25; attempt++) {
            String ticket = "LT-" + datePart + "-" + ThreadLocalRandom.current().nextInt(1000, 10000);
            if (!repository.existsByTicketIgnoreCase(ticket)) {
                return ticket;
            }
        }
        return "LT-" + datePart + "-" + (System.currentTimeMillis() % 100000);
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed.toLowerCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
