package com.example.officebooking.presence;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.time.LocalDate;

public final class PresenceDtos {
    private PresenceDtos() {}

    public record DateRequest(@NotNull(message = "Укажите дату") LocalDate date) {}

    public record PresenceDto(Long id, LocalDate date, PresenceType type, PresenceStatus status,
                              Instant createdAt, Instant cancelledAt) {
        public static PresenceDto from(PresenceRecord r) {
            return new PresenceDto(r.getId(), r.getPresenceDate(), r.getType(), r.getStatus(),
                    r.getCreatedAt(), r.getCancelledAt());
        }
    }

    /** Статус сотрудника на дату, который задаёт руководитель; NONE — снять отметку. */
    public enum PresenceMark { OFFICE, REMOTE, NONE }

    public record SetPresenceRequest(
            @NotNull(message = "Укажите сотрудника") Long userId,
            @NotNull(message = "Укажите дату") LocalDate date,
            @NotNull(message = "Укажите статус") PresenceMark status) {}

    public record PresenceMarkDto(Long userId, LocalDate date, PresenceMark status, Long recordId) {}
}
