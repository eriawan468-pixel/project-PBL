package id.lumajang.tangguh.report;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ReportRepository extends JpaRepository<Report, Long> {

    Optional<Report> findByTicketIgnoreCase(String ticket);

    boolean existsByTicketIgnoreCase(String ticket);
}
