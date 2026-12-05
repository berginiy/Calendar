package com.example.officebooking.remotework;

import com.example.officebooking.settings.LimitRule;

/**
 * Чистое правило приоритета квот: индивидуальная настройка сотрудника (в том числе 0) всегда сильнее общего правила;
 * без неё действует общее правило, если оно включено; иначе лимита нет.
 */
public final class QuotaPolicy {
    private QuotaPolicy() {}

    public enum Source { INDIVIDUAL, GLOBAL, NONE }

    /** Действующий лимит за период: max == null означает «без ограничения». */
    public record Limit(Integer max, Source source) {}

    /** Действующие лимиты сотрудника на неделю и месяц. */
    public record Effective(Limit week, Limit month) {}

    public static Limit resolve(Integer individual, LimitRule globalRuleOrNull) {
        if (individual != null) {
            return new Limit(individual, Source.INDIVIDUAL);
        }
        if (globalRuleOrNull != null && globalRuleOrNull.isEnabled()) {
            return new Limit(globalRuleOrNull.getMaxDays(), Source.GLOBAL);
        }
        return new Limit(null, Source.NONE);
    }
}
