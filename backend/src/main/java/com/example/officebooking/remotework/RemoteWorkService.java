package com.example.officebooking.remotework;

import com.example.officebooking.audit.AuditService;
import com.example.officebooking.common.ApiException;
import com.example.officebooking.common.PeriodValidator;
import com.example.officebooking.presence.BookingRules;
import com.example.officebooking.presence.PresenceRecord;
import com.example.officebooking.presence.PresenceRepository;
import com.example.officebooking.presence.PresenceService;
import com.example.officebooking.presence.PresenceStatus;
import com.example.officebooking.presence.PresenceType;
import com.example.officebooking.remotework.QuotaPolicy.Effective;
import com.example.officebooking.remotework.RemoteWorkDtos.*;
import com.example.officebooking.settings.LimitRule;
import com.example.officebooking.settings.PeriodType;
import com.example.officebooking.settings.SettingsService;
import com.example.officebooking.user.User;
import com.example.officebooking.user.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Учёт удалённой работы: квоты сотрудника, текстовые отчёты по удалённому дню и обзор руководителя.
 * Идентификатор сотрудника для личных операций всегда берётся из токена, а не из запроса.
 */
@Service
public class RemoteWorkService {
    private static final Comparator<User> BY_NAME = Comparator.comparing(User::getLastName, String.CASE_INSENSITIVE_ORDER)
            .thenComparing(User::getFirstName, String.CASE_INSENSITIVE_ORDER);

    private final RemoteWorkReportRepository reports;
    private final PresenceRepository presence;
    private final PresenceService presenceService;
    private final UserRepository users;
    private final RemoteQuotaService quotas;
    private final SettingsService settings;
    private final BookingRules rules;
    private final AuditService audit;
    private final Clock clock;

    public RemoteWorkService(RemoteWorkReportRepository reports, PresenceRepository presence,
                             PresenceService presenceService, UserRepository users, RemoteQuotaService quotas,
                             SettingsService settings, BookingRules rules, AuditService audit, Clock clock) {
        this.reports = reports;
        this.presence = presence;
        this.presenceService = presenceService;
        this.users = users;
        this.quotas = quotas;
        this.settings = settings;
        this.rules = rules;
        this.audit = audit;
        this.clock = clock;
    }

    // ---------------------------------------------------------------- сотрудник: квота

    /** Квота текущего пользователя и её использование в неделе и месяце выбранной даты (по умолчанию — сегодня). */
    @Transactional(readOnly = true)
    public QuotaResponse myQuota(Long userId, LocalDate dateOrNull) {
        LocalDate date = dateOrNull != null ? dateOrNull : rules.today();
        Effective quota = quotas.effectiveForUser(userId);
        LocalDate wFrom = PresenceService.weekStart(date);
        LocalDate wTo = wFrom.plusDays(6);
        LocalDate mFrom = date.withDayOfMonth(1);
        LocalDate mTo = date.with(TemporalAdjusters.lastDayOfMonth());
        return new QuotaResponse(date,
                QuotaPeriod.of(wFrom, wTo, usedRemote(userId, wFrom, wTo), quota.week()),
                QuotaPeriod.of(mFrom, mTo, usedRemote(userId, mFrom, mTo), quota.month()));
    }

    private long usedRemote(Long userId, LocalDate from, LocalDate to) {
        return presence.countByUser_IdAndTypeAndStatusAndPresenceDateBetween(
                userId, PresenceType.REMOTE, PresenceStatus.ACTIVE, from, to);
    }

    // ---------------------------------------------------------------- сотрудник: отчёты

    @Transactional(readOnly = true)
    public ReportDto myReport(Long userId, LocalDate date) {
        boolean remote = hasActiveRemoteDay(userId, date);
        return reports.findByUser_IdAndReportDate(userId, date)
                .map(r -> ReportDto.from(r, remote))
                .orElseGet(() -> ReportDto.empty(date, remote));
    }

    @Transactional
    public ReportDto createReport(Long userId, ReportRequest req) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Пользователь не найден"));
        requireRemoteDay(userId, req.date());
        if (reports.findByUser_IdAndReportDate(userId, req.date()).isPresent()) {
            throw ApiException.conflict("DUPLICATE", "Отчёт на эту дату уже есть. Отредактируйте его");
        }
        List<String> links = ReportLinks.normalize(req.links());
        Instant now = Instant.now(clock);
        RemoteWorkReport r = new RemoteWorkReport();
        r.setUser(user);
        r.setReportDate(req.date());
        r.setText(req.text().trim());
        r.setLinks(String.join("\n", links));
        r.setCreatedAt(now);
        r.setUpdatedAt(now);
        try {
            reports.saveAndFlush(r);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict("DUPLICATE", "Отчёт на эту дату уже есть. Отредактируйте его");
        }
        // текст отчёта в аудит не пишется: это рабочие данные сотрудника
        audit.log(userId, "REMOTE_REPORT_CREATED", "RemoteWorkReport", r.getId(), "date=" + req.date());
        return ReportDto.from(r, true);
    }

    @Transactional
    public ReportDto updateReport(Long userId, Long reportId, ReportUpdateRequest req) {
        RemoteWorkReport r = reports.findById(reportId)
                .orElseThrow(() -> ApiException.notFound("Отчёт не найден"));
        if (!r.getUser().getId().equals(userId)) {
            throw ApiException.forbidden("Нельзя изменять чужие отчёты");
        }
        requireRemoteDay(userId, r.getReportDate());
        r.setText(req.text().trim());
        r.setLinks(String.join("\n", ReportLinks.normalize(req.links())));
        r.setUpdatedAt(Instant.now(clock));
        reports.save(r);
        audit.log(userId, "REMOTE_REPORT_UPDATED", "RemoteWorkReport", r.getId(), "date=" + r.getReportDate());
        return ReportDto.from(r, true);
    }

    private boolean hasActiveRemoteDay(Long userId, LocalDate date) {
        return presence.findByUser_IdAndPresenceDateAndStatus(userId, date, PresenceStatus.ACTIVE)
                .filter(p -> p.getType() == PresenceType.REMOTE).isPresent();
    }

    private void requireRemoteDay(Long userId, LocalDate date) {
        if (!hasActiveRemoteDay(userId, date)) {
            throw ApiException.conflict("NO_REMOTE_DAY",
                    "На эту дату у вас нет запланированной удалённой работы — отчёт можно заполнить только к удалённому дню");
        }
    }

    // ---------------------------------------------------------------- руководитель: обзор

    /** Сотрудники с активным удалённым днём на дату и их отчёты. */
    @Transactional(readOnly = true)
    public ManagerRemoteDay remoteOnDate(LocalDate date) {
        List<PresenceRecord> remote = presence.findAllByDateAndStatusWithUser(date, PresenceStatus.ACTIVE).stream()
                .filter(p -> p.getType() == PresenceType.REMOTE && p.getUser().isEnabled())
                .sorted(Comparator.comparing(PresenceRecord::getUser, BY_NAME))
                .toList();
        Map<Long, RemoteWorkReport> byUser = reports.findAllByDateWithUser(date).stream()
                .collect(Collectors.toMap(r -> r.getUser().getId(), Function.identity(), (a, b) -> a));
        List<ManagerRemoteRow> rows = remote.stream().map(p -> {
            User u = p.getUser();
            RemoteWorkReport r = byUser.get(u.getId());
            return new ManagerRemoteRow(u.getId(), u.fullName(), date,
                    r == null ? ReportStatus.NOT_SUBMITTED : ReportStatus.SUBMITTED,
                    r == null ? null : ReportDto.from(r, true));
        }).toList();
        int submitted = (int) rows.stream().filter(r -> r.reportStatus() == ReportStatus.SUBMITTED).count();
        return new ManagerRemoteDay(date, rows.size(), submitted, rows);
    }

    @Transactional(readOnly = true)
    public List<ManagerReportRow> reportsInPeriod(LocalDate from, LocalDate to, Long userId) {
        PeriodValidator.validate(from, to);
        return reports.findInPeriodWithUser(from, to, userId).stream()
                .map(r -> new ManagerReportRow(r.getUser().getId(), r.getUser().fullName(), r.getReportDate(),
                        r.getText(), r.linkList(), r.getUpdatedAt()))
                .toList();
    }

    // ---------------------------------------------------------------- руководитель: квоты

    @Transactional(readOnly = true)
    public List<UserQuotaRow> quotaOverview() {
        LocalDate today = rules.today();
        LocalDate wFrom = PresenceService.weekStart(today);
        LocalDate wTo = wFrom.plusDays(6);
        LocalDate mFrom = today.withDayOfMonth(1);
        LocalDate mTo = today.with(TemporalAdjusters.lastDayOfMonth());
        Map<PeriodType, LimitRule> active = settings.activeRules();
        Map<Long, Long> weekUsed = usedByUser(wFrom, wTo);
        Map<Long, Long> monthUsed = usedByUser(mFrom, mTo);
        return users.findAllByEnabledTrueOrderByLastNameAscFirstNameAsc().stream()
                .map(u -> row(u, quotas.effective(u, active), weekUsed.getOrDefault(u.getId(), 0L),
                        monthUsed.getOrDefault(u.getId(), 0L), wFrom, wTo, mFrom, mTo))
                .toList();
    }

    /**
     * Задаёт индивидуальную квоту. null в запросе — сбросить индивидуальное значение и вернуться к общему правилу.
     * Уже оформленные удалённые дни не отменяются: новая квота действует на следующие заявки.
     */
    @Transactional
    public UserQuotaRow updateQuota(Long actorId, Long userId, QuotaUpdateRequest req) {
        // блокировка пользователя — та же, что при записи на день: квота не изменится посреди проверки лимита
        presenceService.lockUser(userId);
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Сотрудник не найден"));
        String before = describe(user);
        user.setRemoteWeekLimit(req.weekLimit());
        user.setRemoteMonthLimit(req.monthLimit());
        user.setUpdatedAt(Instant.now(clock));
        users.save(user);
        audit.log(actorId, "REMOTE_QUOTA_CHANGED", "User", userId, "before: " + before + " | after: " + describe(user));

        LocalDate today = rules.today();
        LocalDate wFrom = PresenceService.weekStart(today);
        LocalDate wTo = wFrom.plusDays(6);
        LocalDate mFrom = today.withDayOfMonth(1);
        LocalDate mTo = today.with(TemporalAdjusters.lastDayOfMonth());
        return row(user, quotas.effective(user), usedRemote(userId, wFrom, wTo), usedRemote(userId, mFrom, mTo),
                wFrom, wTo, mFrom, mTo);
    }

    private static String describe(User u) {
        return "week=" + (u.getRemoteWeekLimit() == null ? "default" : u.getRemoteWeekLimit())
                + ", month=" + (u.getRemoteMonthLimit() == null ? "default" : u.getRemoteMonthLimit());
    }

    private static UserQuotaRow row(User u, Effective q, long weekUsed, long monthUsed, LocalDate wFrom, LocalDate wTo,
                                    LocalDate mFrom, LocalDate mTo) {
        return new UserQuotaRow(u.getId(), u.fullName(), u.getEmail(), u.isEnabled(),
                u.getRemoteWeekLimit(), u.getRemoteMonthLimit(),
                QuotaPeriod.of(wFrom, wTo, weekUsed, q.week()), QuotaPeriod.of(mFrom, mTo, monthUsed, q.month()));
    }

    private Map<Long, Long> usedByUser(LocalDate from, LocalDate to) {
        Map<Long, Long> result = new HashMap<>();
        for (Object[] row : presence.aggregateByUser(from, to)) {
            if (row[1] == PresenceType.REMOTE && row[2] == PresenceStatus.ACTIVE) {
                result.merge((Long) row[0], (Long) row[3], Long::sum);
            }
        }
        return result;
    }
}
