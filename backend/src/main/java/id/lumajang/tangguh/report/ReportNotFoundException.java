package id.lumajang.tangguh.report;

public class ReportNotFoundException extends RuntimeException {

    public ReportNotFoundException(String message) {
        super(message);
    }

    public static ReportNotFoundException byTicket(String ticket) {
        return new ReportNotFoundException("Laporan dengan tiket " + ticket + " tidak ditemukan.");
    }

    public static ReportNotFoundException byId(Long id) {
        return new ReportNotFoundException("Laporan dengan id " + id + " tidak ditemukan.");
    }
}
