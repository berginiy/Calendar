package com.example.officebooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.officebooking.user.Role;
import com.example.officebooking.user.User;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** Руководитель отмечает присутствие за сотрудника: PUT /api/manager/presence. */
@AutoConfigureMockMvc
class ManagerPresenceIntegrationTest extends IntegrationTestBase {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private String login(String email, String password) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}")).andReturn();
        assertThat(r.getResponse().getStatus()).isEqualTo(200);
        return "Bearer " + json.readTree(r.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String manager() throws Exception {
        return login("manager@test.local", "Manager#12345");
    }

    private String token(User u) throws Exception {
        return login(u.getEmail(), PASSWORD);
    }

    private MvcResult mark(String token, long userId, LocalDate date, String status) throws Exception {
        return mvc.perform(put("/api/manager/presence").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":" + userId + ",\"date\":\"" + date + "\",\"status\":\"" + status + "\"}")).andReturn();
    }

    private String activeType(long userId, LocalDate date) {
        var list = jdbc.queryForList("select type from presence_records where user_id = ? and presence_date = ? "
                + "and status = 'ACTIVE'", String.class, userId, date);
        return list.isEmpty() ? null : list.get(0);
    }

    private int remoteByEmployee(String token, LocalDate date) throws Exception {
        return mvc.perform(post("/api/remote-days").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"date\":\"" + date + "\"}"))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void managerMarksOfficeSwitchesToRemoteAndClears() throws Exception {
        User emp = newUser("Marked", Role.EMPLOYEE);
        String mgr = manager();
        LocalDate mon = futureMonday();

        MvcResult office = mark(mgr, emp.getId(), mon, "OFFICE");
        assertThat(office.getResponse().getStatus()).isEqualTo(200);
        assertThat(json.readTree(office.getResponse().getContentAsString()).get("status").asText()).isEqualTo("OFFICE");
        assertThat(activeType(emp.getId(), mon)).isEqualTo("OFFICE");

        // смена статуса: офис отменяется, создаётся удалёнка
        assertThat(mark(mgr, emp.getId(), mon, "REMOTE").getResponse().getStatus()).isEqualTo(200);
        assertThat(activeType(emp.getId(), mon)).isEqualTo("REMOTE");
        assertThat(jdbc.queryForObject("select count(*) from presence_records where user_id = ? and presence_date = ?",
                Integer.class, emp.getId(), mon)).isEqualTo(2);

        // повтор того же статуса ничего не создаёт
        assertThat(mark(mgr, emp.getId(), mon, "REMOTE").getResponse().getStatus()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from presence_records where user_id = ? and presence_date = ?",
                Integer.class, emp.getId(), mon)).isEqualTo(2);

        // снять отметку
        assertThat(mark(mgr, emp.getId(), mon, "NONE").getResponse().getStatus()).isEqualTo(200);
        assertThat(activeType(emp.getId(), mon)).isNull();
    }

    @Test
    void employeeSeesTheMarkAndGetsNotification() throws Exception {
        User emp = newUser("Notified", Role.EMPLOYEE);
        LocalDate mon = futureMonday();
        mark(manager(), emp.getId(), mon, "OFFICE");

        MvcResult cal = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .get("/api/calendar?from=" + mon + "&to=" + mon).header("Authorization", token(emp))).andReturn();
        JsonNode day = json.readTree(cal.getResponse().getContentAsString()).get(0);
        assertThat(day.get("myStatus").asText()).isEqualTo("OFFICE");
        assertThat(jdbc.queryForObject("select count(*) from notifications where user_id = ? and type = 'PRESENCE_SET_BY_MANAGER'",
                Integer.class, emp.getId())).isEqualTo(1);
    }

    @Test
    void remoteQuotaOfEmployeeStillApplies() throws Exception {
        User emp = newUser("Limited", Role.EMPLOYEE);
        String mgr = manager();
        LocalDate mon = futureMonday();
        assertThat(mark(mgr, emp.getId(), mon, "REMOTE").getResponse().getStatus()).isEqualTo(200);
        // общий недельный лимит = 1
        MvcResult second = mark(mgr, emp.getId(), mon.plusDays(1), "REMOTE");
        assertThat(second.getResponse().getStatus()).isEqualTo(409);
        assertThat(json.readTree(second.getResponse().getContentAsString()).get("code").asText())
                .isEqualTo("REMOTE_LIMIT_EXCEEDED");
    }

    @Test
    void failedSwitchKeepsPreviousMark() throws Exception {
        User a = newUser("Keeper", Role.EMPLOYEE);
        User b = newUser("Taker", Role.EMPLOYEE);
        String mgr = manager();
        LocalDate mon = futureMonday();
        jdbc.update("update app_settings set office_capacity = 1");

        assertThat(mark(mgr, a.getId(), mon, "REMOTE").getResponse().getStatus()).isEqualTo(200);
        assertThat(mark(mgr, b.getId(), mon, "OFFICE").getResponse().getStatus()).isEqualTo(200);

        // единственное место занято: перевод A в офис отклоняется, удалёнка A должна сохраниться
        MvcResult res = mark(mgr, a.getId(), mon, "OFFICE");
        assertThat(res.getResponse().getStatus()).isEqualTo(409);
        assertThat(activeType(a.getId(), mon)).isEqualTo("REMOTE");
    }

    @Test
    void pastDatesAndDisabledUsersAreRejected() throws Exception {
        User emp = newUser("Gone", Role.EMPLOYEE);
        String mgr = manager();
        assertThat(mark(mgr, emp.getId(), LocalDate.now().minusDays(10), "OFFICE").getResponse().getStatus()).isEqualTo(409);

        jdbc.update("update users set enabled = false where id = ?", emp.getId());
        assertThat(mark(mgr, emp.getId(), futureMonday(), "OFFICE").getResponse().getStatus()).isEqualTo(403);
    }

    @Test
    void employeeCannotMarkOthersAndRequestIsValidated() throws Exception {
        User a = newUser("Actor", Role.EMPLOYEE);
        User b = newUser("Target", Role.EMPLOYEE);
        mvc.perform(put("/api/manager/presence").header("Authorization", token(a))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":" + b.getId() + ",\"date\":\"" + futureMonday() + "\",\"status\":\"OFFICE\"}"))
                .andExpect(status().isForbidden());
        assertThat(activeType(b.getId(), futureMonday())).isNull();

        assertThat(mvc.perform(put("/api/manager/presence").header("Authorization", manager())
                .contentType(MediaType.APPLICATION_JSON).content("{\"userId\":" + b.getId() + "}"))
                .andReturn().getResponse().getStatus()).isEqualTo(400);
    }

    @Test
    void employeeOwnRemoteDayIsNotAffectedByManagerEndpointRules() throws Exception {
        // самостоятельная запись сотрудника работает как раньше
        User emp = newUser("Own", Role.EMPLOYEE);
        assertThat(remoteByEmployee(token(emp), futureMonday())).isEqualTo(201);
    }
}
