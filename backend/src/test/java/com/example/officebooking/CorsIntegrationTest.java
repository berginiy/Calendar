package com.example.officebooking;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Браузер перед запросом с другого адреса (сайт на Netlify, API на Render) отправляет предварительный запрос OPTIONS.
 * Если метод не разрешён, действие молча блокируется (так было с PATCH смены статуса задачи).
 */
@AutoConfigureMockMvc
class CorsIntegrationTest extends IntegrationTestBase {
    @Autowired MockMvc mvc;

    private void preflight(String method, String path) throws Exception {
        mvc.perform(options(path)
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", method)
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }

    @Test
    void allMethodsUsedByFrontendPassPreflight() throws Exception {
        preflight("GET", "/api/calendar");
        preflight("POST", "/api/remote-days");
        preflight("PUT", "/api/tasks/1");
        preflight("PATCH", "/api/tasks/1/status");
        preflight("DELETE", "/api/tasks/1");
    }

    @Test
    void foreignOriginIsRejected() throws Exception {
        mvc.perform(options("/api/calendar")
                        .header("Origin", "https://evil.example.com")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }
}
