package com.example.officebooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/** Дополнение «Удалёнка, отчёты, места»: индивидуальные квоты, отчёты по удалённому дню, обзор руководителя. */
@AutoConfigureMockMvc
class RemoteWorkIntegrationTest extends IntegrationTestBase {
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

    private JsonNode body(MvcResult r) throws Exception {
        return json.readTree(r.getResponse().getContentAsString());
    }

    private int remote(String token, LocalDate date) throws Exception {
        return mvc.perform(post("/api/remote-days").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"date\":\"" + date + "\"}"))
                .andReturn().getResponse().getStatus();
    }

    private MvcResult setQuota(String mgr, long userId, String payload) throws Exception {
        return mvc.perform(put("/api/manager/remote-work/quotas/" + userId).header("Authorization", mgr)
                .contentType(MediaType.APPLICATION_JSON).content(payload)).andReturn();
    }

    private MvcResult createReport(String token, LocalDate date, String text, String linksJson) throws Exception {
        return mvc.perform(post("/api/remote-work/report").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"date\":\"" + date + "\",\"text\":\"" + text + "\",\"links\":" + linksJson + "}")).andReturn();
    }

    // ------------------------------------------------------------------ квоты

    @Test
    void individualQuotaOverridesGlobalWeeklyLimit() throws Exception {
        User emp = newUser("Quota", Role.EMPLOYEE);
        String t = token(emp);
        LocalDate mon = futureMonday();

        // общий недельный лимит = 1: второй день той же недели запрещён
        assertThat(remote(t, mon)).isEqualTo(201);
        assertThat(remote(t, mon.plusDays(1))).isEqualTo(409);

        // индивидуально 3 дня в неделю: теперь можно
        MvcResult set = setQuota(manager(), emp.getId(), "{\"weekLimit\":3,\"monthLimit\":null}");
        assertThat(set.getResponse().getStatus()).isEqualTo(200);
        assertThat(remote(t, mon.plusDays(1))).isEqualTo(201);
        assertThat(remote(t, mon.plusDays(2))).isEqualTo(201);
        assertThat(remote(t, mon.plusDays(3))).isEqualTo(409);

        MvcResult q = mvc.perform(get("/api/remote-work/quota?date=" + mon).header("Authorization", t)).andReturn();
        JsonNode week = body(q).get("week");
        assertThat(week.get("limit").asInt()).isEqualTo(3);
        assertThat(week.get("used").asInt()).isEqualTo(3);
        assertThat(week.get("remaining").asInt()).isZero();
        assertThat(week.get("source").asText()).isEqualTo("INDIVIDUAL");
        assertThat(body(q).get("month").get("source").asText()).isEqualTo("GLOBAL");
    }

    @Test
    void zeroQuotaForbidsRemoteAndResetRestoresGlobalRule() throws Exception {
        User emp = newUser("Zero", Role.EMPLOYEE);
        String t = token(emp);
        String mgr = manager();
        LocalDate mon = futureMonday();

        setQuota(mgr, emp.getId(), "{\"weekLimit\":0,\"monthLimit\":null}");
        assertThat(remote(t, mon)).isEqualTo(409);

        // сброс индивидуальных значений возвращает общее правило (1 день в неделю)
        setQuota(mgr, emp.getId(), "{\"weekLimit\":null,\"monthLimit\":null}");
        assertThat(remote(t, mon)).isEqualTo(201);
    }

    @Test
    void calendarExplainsIndividualLimit() throws Exception {
        User emp = newUser("Cal", Role.EMPLOYEE);
        String t = token(emp);
        LocalDate mon = futureMonday();
        setQuota(manager(), emp.getId(), "{\"weekLimit\":0,\"monthLimit\":null}");
        MvcResult cal = mvc.perform(get("/api/calendar?from=" + mon + "&to=" + mon).header("Authorization", t)).andReturn();
        JsonNode day = body(cal).get(0);
        assertThat(day.get("canRemote").asBoolean()).isFalse();
        assertThat(day.get("remoteReason").asText()).contains("лимит");
    }

    @Test
    void invalidQuotaIsRejected() throws Exception {
        User emp = newUser("Bad", Role.EMPLOYEE);
        assertThat(setQuota(manager(), emp.getId(), "{\"weekLimit\":8,\"monthLimit\":null}").getResponse().getStatus())
                .isEqualTo(400);
        assertThat(setQuota(manager(), emp.getId(), "{\"weekLimit\":-1,\"monthLimit\":null}").getResponse().getStatus())
                .isEqualTo(400);
    }

    @Test
    void employeeCannotManageQuotasOrSeeManagerViews() throws Exception {
        User emp = newUser("Plain", Role.EMPLOYEE);
        String t = token(emp);
        mvc.perform(put("/api/manager/remote-work/quotas/" + emp.getId()).header("Authorization", t)
                .contentType(MediaType.APPLICATION_JSON).content("{\"weekLimit\":5,\"monthLimit\":null}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/manager/remote-work/quotas").header("Authorization", t)).andExpect(status().isForbidden());
        mvc.perform(get("/api/manager/remote-work?date=" + futureMonday()).header("Authorization", t))
                .andExpect(status().isForbidden());
    }

    @Test
    void quotaChangeIsAudited() throws Exception {
        User emp = newUser("Audit", Role.EMPLOYEE);
        setQuota(manager(), emp.getId(), "{\"weekLimit\":2,\"monthLimit\":8}");
        Integer n = jdbc.queryForObject("select count(*) from audit_log where action = 'REMOTE_QUOTA_CHANGED'", Integer.class);
        assertThat(n).isEqualTo(1);
    }

    // ------------------------------------------------------------------ отчёты

    @Test
    void reportRequiresRemoteDayAndCanBeCreatedAndUpdated() throws Exception {
        String t = token(newUser("Rep", Role.EMPLOYEE));
        LocalDate mon = futureMonday();

        assertThat(createReport(t, mon, "План", "[]").getResponse().getStatus()).isEqualTo(409);

        assertThat(remote(t, mon)).isEqualTo(201);
        MvcResult empty = mvc.perform(get("/api/remote-work/report?date=" + mon).header("Authorization", t)).andReturn();
        assertThat(body(empty).get("status").asText()).isEqualTo("NOT_SUBMITTED");
        assertThat(body(empty).get("remoteDayActive").asBoolean()).isTrue();

        MvcResult created = createReport(t, mon, "Подготовить релиз", "[\"https://jira.example.com/browse/A-1\"]");
        assertThat(created.getResponse().getStatus()).isEqualTo(201);
        long id = body(created).get("id").asLong();
        assertThat(body(created).get("status").asText()).isEqualTo("SUBMITTED");
        assertThat(body(created).get("links").get(0).asText()).isEqualTo("https://jira.example.com/browse/A-1");

        // повторный POST на ту же дату — конфликт
        assertThat(createReport(t, mon, "Ещё раз", "[]").getResponse().getStatus()).isEqualTo(409);

        MvcResult updated = mvc.perform(put("/api/remote-work/report/" + id).header("Authorization", t)
                .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Обновлённый план\",\"links\":[]}")).andReturn();
        assertThat(updated.getResponse().getStatus()).isEqualTo(200);
        assertThat(body(updated).get("text").asText()).isEqualTo("Обновлённый план");
        assertThat(body(updated).get("links")).isEmpty();
    }

    @Test
    void reportValidatesTextAndLinks() throws Exception {
        String t = token(newUser("Val", Role.EMPLOYEE));
        LocalDate mon = futureMonday();
        remote(t, mon);
        assertThat(createReport(t, mon, "   ", "[]").getResponse().getStatus()).isEqualTo(400);
        assertThat(createReport(t, mon, "План", "[\"javascript:alert(1)\"]").getResponse().getStatus()).isEqualTo(400);
        assertThat(createReport(t, mon, "План", "[\"ftp://example.com/x\"]").getResponse().getStatus()).isEqualTo(400);
    }

    @Test
    void cannotEditSomeoneElsesReport() throws Exception {
        String owner = token(newUser("Owner", Role.EMPLOYEE));
        String other = token(newUser("Other", Role.EMPLOYEE));
        LocalDate mon = futureMonday();
        remote(owner, mon);
        long id = body(createReport(owner, mon, "Личный план", "[]")).get("id").asLong();
        mvc.perform(put("/api/remote-work/report/" + id).header("Authorization", other)
                .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Взлом\",\"links\":[]}"))
                .andExpect(status().isForbidden());
        // чужой отчёт не виден и через личный GET: возвращается пустой отчёт самого пользователя
        MvcResult mine = mvc.perform(get("/api/remote-work/report?date=" + mon).header("Authorization", other)).andReturn();
        assertThat(body(mine).get("status").asText()).isEqualTo("NOT_SUBMITTED");
    }

    @Test
    void reportCannotBeEditedAfterRemoteDayIsCancelled() throws Exception {
        String t = token(newUser("Cancel", Role.EMPLOYEE));
        LocalDate mon = futureMonday();
        MvcResult day = mvc.perform(post("/api/remote-days").header("Authorization", t)
                .contentType(MediaType.APPLICATION_JSON).content("{\"date\":\"" + mon + "\"}")).andReturn();
        long dayId = body(day).get("id").asLong();
        long reportId = body(createReport(t, mon, "План", "[]")).get("id").asLong();
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/remote-days/" + dayId)
                .header("Authorization", t)).andExpect(status().isOk());
        mvc.perform(put("/api/remote-work/report/" + reportId).header("Authorization", t)
                .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Правка\",\"links\":[]}"))
                .andExpect(status().isConflict());
    }

    // ------------------------------------------------------------------ руководитель

    @Test
    void managerSeesRemoteEmployeesWithReportStatus() throws Exception {
        User a = newUser("Anna", Role.EMPLOYEE);
        User b = newUser("Boris", Role.EMPLOYEE);
        String ta = token(a);
        String tb = token(b);
        LocalDate mon = futureMonday();
        remote(ta, mon);
        remote(tb, mon);
        createReport(ta, mon, "Разбор багов", "[\"https://jira.example.com/browse/B-7\"]");

        MvcResult r = mvc.perform(get("/api/manager/remote-work?date=" + mon).header("Authorization", manager())).andReturn();
        JsonNode res = body(r);
        assertThat(res.get("total").asInt()).isEqualTo(2);
        assertThat(res.get("submitted").asInt()).isEqualTo(1);
        for (JsonNode row : res.get("rows")) {
            if (row.get("userId").asLong() == a.getId()) {
                assertThat(row.get("reportStatus").asText()).isEqualTo("SUBMITTED");
                assertThat(row.get("report").get("text").asText()).isEqualTo("Разбор багов");
                assertThat(row.get("report").get("links").get(0).asText()).isEqualTo("https://jira.example.com/browse/B-7");
            } else {
                assertThat(row.get("reportStatus").asText()).isEqualTo("NOT_SUBMITTED");
                assertThat(row.get("report").isNull()).isTrue();
            }
        }

        MvcResult period = mvc.perform(get("/api/manager/remote-work/reports?from=" + mon + "&to=" + mon.plusDays(6))
                .header("Authorization", manager())).andReturn();
        assertThat(body(period)).hasSize(1);
        assertThat(body(period).get(0).get("userName").asText()).contains("Anna");
    }

    @Test
    void managerQuotaOverviewListsUsageAndEffectiveLimits() throws Exception {
        User emp = newUser("Over", Role.EMPLOYEE);
        setQuota(manager(), emp.getId(), "{\"weekLimit\":2,\"monthLimit\":null}");
        MvcResult r = mvc.perform(get("/api/manager/remote-work/quotas").header("Authorization", manager())).andReturn();
        JsonNode row = null;
        for (JsonNode n : body(r)) if (n.get("userId").asLong() == emp.getId()) row = n;
        assertThat(row).isNotNull();
        assertThat(row.get("individualWeekLimit").asInt()).isEqualTo(2);
        assertThat(row.get("individualMonthLimit").isNull()).isTrue();
        assertThat(row.get("week").get("limit").asInt()).isEqualTo(2);
        assertThat(row.get("month").get("source").asText()).isEqualTo("GLOBAL");
    }
}
