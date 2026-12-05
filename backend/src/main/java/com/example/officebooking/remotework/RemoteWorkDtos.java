package com.example.officebooking.remotework;

import com.example.officebooking.remotework.QuotaPolicy.Limit;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class RemoteWorkDtos {
    private RemoteWorkDtos() {}

    public enum ReportStatus { NOT_SUBMITTED, SUBMITTED }

    /** Использование квоты за период. limit == null и unlimited — лимита нет. */
    public record QuotaPeriod(LocalDate from, LocalDate to, long used, Integer limit, boolean unlimited,
                              Long remaining, QuotaPolicy.Source source) {
        public static QuotaPeriod of(LocalDate from, LocalDate to, long used, Limit limit) {
            if (limit.max() == null) {
                return new QuotaPeriod(from, to, used, null, true, null, limit.source());
            }
            return new QuotaPeriod(from, to, used, limit.max(), false, Math.max(0, limit.max() - used), limit.source());
        }
    }

    public record QuotaResponse(LocalDate date, QuotaPeriod week, QuotaPeriod month) {}

    public record ReportRequest(
            @NotNull(message = "Укажите дату") LocalDate date,
            @NotBlank(message = "Опишите планируемые задачи") @Size(max = 4000, message = "Текст не длиннее 4000 символов") String text,
            @Size(max = 10, message = "Можно добавить не более 10 ссылок") List<@Size(max = 500, message = "Ссылка длиннее 500 символов") String> links) {}

    public record ReportUpdateRequest(
            @NotBlank(message = "Опишите планируемые задачи") @Size(max = 4000, message = "Текст не длиннее 4000 символов") String text,
            @Size(max = 10, message = "Можно добавить не более 10 ссылок") List<@Size(max = 500, message = "Ссылка длиннее 500 символов") String> links) {}

    /** Отчёт на дату. При status == NOT_SUBMITTED id и updatedAt пустые, text пустой. */
    public record ReportDto(Long id, LocalDate date, ReportStatus status, String text, List<String> links,
                            boolean remoteDayActive, Instant createdAt, Instant updatedAt) {
        public static ReportDto from(RemoteWorkReport r, boolean remoteDayActive) {
            return new ReportDto(r.getId(), r.getReportDate(), ReportStatus.SUBMITTED, r.getText(), r.linkList(),
                    remoteDayActive, r.getCreatedAt(), r.getUpdatedAt());
        }

        public static ReportDto empty(LocalDate date, boolean remoteDayActive) {
            return new ReportDto(null, date, ReportStatus.NOT_SUBMITTED, "", List.of(), remoteDayActive, null, null);
        }
    }

    /** Строка списка руководителя: сотрудник с удалённым днём на дату и его отчёт (если есть). */
    public record ManagerRemoteRow(Long userId, String userName, LocalDate date, ReportStatus reportStatus,
                                   ReportDto report) {}

    public record ManagerRemoteDay(LocalDate date, int total, int submitted, List<ManagerRemoteRow> rows) {}

    public record ManagerReportRow(Long userId, String userName, LocalDate date, String text, List<String> links,
                                   Instant updatedAt) {}

    public record QuotaUpdateRequest(
            @Min(value = 0, message = "Недельная квота не может быть отрицательной")
            @Max(value = 7, message = "Недельная квота не может превышать 7 дней") Integer weekLimit,
            @Min(value = 0, message = "Месячная квота не может быть отрицательной")
            @Max(value = 31, message = "Месячная квота не может превышать 31 день") Integer monthLimit) {}

    /** Квота сотрудника для руководителя: индивидуальные значения, действующие значения и использование сейчас. */
    public record UserQuotaRow(Long userId, String userName, String email, boolean enabled,
                               Integer individualWeekLimit, Integer individualMonthLimit,
                               QuotaPeriod week, QuotaPeriod month) {}
}
