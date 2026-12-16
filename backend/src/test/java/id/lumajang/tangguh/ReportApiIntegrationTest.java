package id.lumajang.tangguh;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import id.lumajang.tangguh.report.ReportRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReportApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ReportRepository reportRepository;

    @BeforeEach
    void cleanDatabase() {
        reportRepository.deleteAll();
    }

    @Test
    void fullReportLifecycle() throws Exception {
        String payload = """
                {
                  "title": "Banjir di bantaran sungai",
                  "category": "Banjir",
                  "kecamatan": "Pasirian",
                  "description": "Air sungai meluap setelah hujan deras.",
                  "date": "2026-12-09",
                  "lat": -8.2057,
                  "lng": 113.1118,
                  "reporterName": "Budi",
                  "reporterEmail": "budi@mail.com"
                }
                """;

        String createdJson = mockMvc.perform(post("/api/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.ticket", startsWith("LT-")))
                .andExpect(jsonPath("$.status").value("Menunggu"))
                .andExpect(jsonPath("$.timeLabel").value("9 Desember 2026"))
                .andExpect(jsonPath("$.timeline", hasSize(4)))
                .andReturn()
                .getResponse()
                .getContentAsString();

        JsonNode created = objectMapper.readTree(createdJson);
        String ticket = created.get("ticket").asText();

        mockMvc.perform(get("/api/reports/{ticket}", ticket))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticket").value(ticket))
                .andExpect(jsonPath("$.reporterEmail").value("budi@mail.com"));

        mockMvc.perform(patch("/api/reports/{ticket}/status", ticket)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"Diproses\",\"note\":\"Tim menuju lokasi\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Diproses"))
                .andExpect(jsonPath("$.note").value("Tim menuju lokasi"))
                .andExpect(jsonPath("$.timeline[2].state").value("active"));

        mockMvc.perform(get("/api/reports").param("status", "Diproses"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        mockMvc.perform(get("/api/reports").param("status", "Selesai"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/reports/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.byStatus.Diproses").value(1));

        mockMvc.perform(delete("/api/reports/{ticket}", ticket))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/reports/{ticket}", ticket))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectInvalidPayload() throws Exception {
        mockMvc.perform(post("/api/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"\",\"category\":\"Banjir\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title").exists());
    }

    @Test
    void unknownTicketReturnsNotFound() throws Exception {
        mockMvc.perform(get("/api/reports/LT-TIDAK-ADA"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void healthEndpointReportsDatabaseConnected() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").value("connected"));
    }
}
