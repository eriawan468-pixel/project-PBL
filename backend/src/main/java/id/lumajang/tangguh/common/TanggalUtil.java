package id.lumajang.tangguh.common;

import java.time.LocalDate;

public final class TanggalUtil {

    private static final String[] NAMA_BULAN = {
            "Januari", "Februari", "Maret", "April", "Mei", "Juni",
            "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    };

    private TanggalUtil() {
    }

    /** Contoh keluaran: "9 Desember 2026". */
    public static String format(LocalDate date) {
        if (date == null) {
            return "";
        }
        return date.getDayOfMonth() + " " + NAMA_BULAN[date.getMonthValue() - 1] + " " + date.getYear();
    }
}
