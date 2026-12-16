package id.lumajang.tangguh.config;

import id.lumajang.tangguh.common.TanggalUtil;
import id.lumajang.tangguh.report.Report;
import id.lumajang.tangguh.report.ReportRepository;
import id.lumajang.tangguh.report.ReportStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Mengisi contoh laporan saat database masih kosong, supaya dashboard admin
 * langsung ada datanya ketika project pertama kali dijalankan.
 * Matikan dengan APP_SEED_DEMO_DATA=false.
 */
@Configuration
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class DemoDataSeeder {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final DateTimeFormatter TICKET_DATE = DateTimeFormatter.BASIC_ISO_DATE;

    @Bean
    public ApplicationRunner seedDemoReports(ReportRepository repository) {
        return args -> {
            if (repository.count() > 0) {
                log.info("Seeder dilewati karena tabel reports sudah berisi data.");
                return;
            }

            LocalDate today = LocalDate.now();

            List<Report> reports = List.of(
                    report(today, 1001, "Banjir merendam permukiman warga",
                            "Banjir", "Pasirian",
                            "Hujan deras sejak malam menyebabkan air sungai meluap dan merendam puluhan rumah warga.",
                            today.minusDays(1), -8.2057, 113.1118, ReportStatus.MENUNGGU,
                            null, "Budi Santoso", "budi@mail.com"),
                    report(today, 1002, "Longsor menutup akses jalan desa",
                            "Longsor", "Pronojiwo",
                            "Material longsor menutup badan jalan penghubung antar desa. Akses kendaraan roda empat terhenti.",
                            today.minusDays(2), -8.1683, 112.9737, ReportStatus.DIPROSES,
                            "Alat berat sudah dikerahkan menuju lokasi.", "Eriawan", "eriawan@mail.com"),
                    report(today, 1003, "Hujan abu vulkanik di kawasan lereng",
                            "Erupsi / Lahar", "Candipuro",
                            "Warga melaporkan hujan abu tipis. Disarankan memakai masker saat beraktivitas di luar ruangan.",
                            today.minusDays(3), -8.1857, 113.0289, ReportStatus.SELESAI,
                            "Pembersihan jalan dan pembagian masker telah selesai.", "Siti Aminah", "siti@mail.com"),
                    report(today, 1004, "Getaran gempa terasa di pesisir",
                            "Gempa", "Tempursari",
                            "Getaran gempa terasa cukup kuat selama beberapa detik. Belum ada laporan kerusakan bangunan.",
                            today.minusDays(4), -8.3079, 112.9780, ReportStatus.MENUNGGU,
                            null, "Rudi Hartono", "rudi@mail.com"),
                    report(today, 1005, "Saluran irigasi tersumbat sampah",
                            "Banjir", "Lumajang",
                            "Saluran irigasi tersumbat sampah sehingga air meluap ke jalan dan area persawahan.",
                            today.minusDays(5), -8.1335, 113.2246, ReportStatus.DIPROSES,
                            "Petugas kebersihan sedang melakukan pembersihan saluran.", "Dewi Lestari", "dewi@mail.com"),
                    report(today, 1006, "Pohon tumbang menutup jalur wisata",
                            "Lainnya", "Senduro",
                            "Pohon besar tumbang setelah angin kencang dan menutup sebagian jalur menuju kawasan wisata.",
                            today.minusDays(6), -8.1028, 113.0305, ReportStatus.DITOLAK,
                            "Lokasi sudah ditangani oleh petugas setempat sebelum laporan diverifikasi.", "Agus Salim", "agus@mail.com"),
                    report(today, 1007, "Retakan tanah di area perbukitan",
                            "Longsor", "Gucialit",
                            "Muncul retakan tanah sepanjang sekitar 15 meter di area perbukitan dekat permukiman.",
                            today.minusDays(8), -8.0361, 113.1322, ReportStatus.SELESAI,
                            "Sudah dipasang rambu peringatan dan dilakukan pengecekan oleh BPBD.", "Nur Aisyah", "nur@mail.com")
            );

            repository.saveAll(reports);
            log.info("Seeder menambahkan {} contoh laporan ke database.", reports.size());
        };
    }

    private Report report(
            LocalDate ticketDate,
            int sequence,
            String title,
            String category,
            String kecamatan,
            String description,
            LocalDate eventDate,
            double lat,
            double lng,
            ReportStatus status,
            String note,
            String reporterName,
            String reporterEmail
    ) {
        Report report = new Report();
        report.setTicket("LT-" + TICKET_DATE.format(ticketDate) + "-" + sequence);
        report.setTitle(title);
        report.setCategory(category);
        report.setKecamatan(kecamatan);
        report.setDescription(description);
        report.setDate(eventDate);
        report.setTimeLabel(TanggalUtil.format(eventDate));
        report.setLat(lat);
        report.setLng(lng);
        report.setStatus(status);
        report.setNote(note);
        report.setReporterName(reporterName);
        report.setReporterEmail(reporterEmail);
        return report;
    }
}
