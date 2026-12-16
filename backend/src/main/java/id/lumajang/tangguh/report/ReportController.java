package id.lumajang.tangguh.report;

import id.lumajang.tangguh.report.dto.CreateReportRequest;
import id.lumajang.tangguh.report.dto.ReportResponse;
import id.lumajang.tangguh.report.dto.ReportStatsResponse;
import id.lumajang.tangguh.report.dto.UpdateStatusRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping
    public List<ReportResponse> findAll(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String kecamatan,
            @RequestParam(required = false) String q
    ) {
        return reportService.findAll(status, category, kecamatan, q);
    }

    @GetMapping("/stats")
    public ReportStatsResponse stats() {
        return reportService.stats();
    }

    @GetMapping("/by-id/{id}")
    public ReportResponse findById(@PathVariable Long id) {
        return reportService.findById(id);
    }

    @GetMapping("/{ticket}")
    public ReportResponse findByTicket(@PathVariable String ticket) {
        return reportService.findByTicket(ticket);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse create(@Valid @RequestBody CreateReportRequest request) {
        return reportService.create(request);
    }

    @PatchMapping("/{ticket}/status")
    public ReportResponse updateStatus(
            @PathVariable String ticket,
            @Valid @RequestBody UpdateStatusRequest request
    ) {
        return reportService.updateStatus(ticket, request);
    }

    @DeleteMapping("/{ticket}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteByTicket(@PathVariable String ticket) {
        reportService.deleteByTicket(ticket);
    }

    @DeleteMapping("/by-id/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteById(@PathVariable Long id) {
        reportService.deleteById(id);
    }
}
