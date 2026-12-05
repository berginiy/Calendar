package com.example.officebooking.remotework;

import com.example.officebooking.common.ApiException;
import com.example.officebooking.remotework.QuotaPolicy.Effective;
import com.example.officebooking.settings.LimitRule;
import com.example.officebooking.settings.PeriodType;
import com.example.officebooking.settings.SettingsService;
import com.example.officebooking.user.User;
import com.example.officebooking.user.UserRepository;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Единая точка определения действующей квоты удалённой работы сотрудника (индивидуальная → общая → без лимита). */
@Service
public class RemoteQuotaService {
    private final SettingsService settingsService;
    private final UserRepository users;

    public RemoteQuotaService(SettingsService settingsService, UserRepository users) {
        this.settingsService = settingsService;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public Effective effective(User user) {
        return effective(user, settingsService.activeRules());
    }

    @Transactional(readOnly = true)
    public Effective effectiveForUser(Long userId) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Пользователь не найден"));
        return effective(user);
    }

    /** Вариант для массовых расчётов: активные правила передаются снаружи, чтобы не читать их для каждого пользователя. */
    public Effective effective(User user, Map<PeriodType, LimitRule> activeRules) {
        return new Effective(
                QuotaPolicy.resolve(user.getRemoteWeekLimit(), activeRules.get(PeriodType.WEEKLY)),
                QuotaPolicy.resolve(user.getRemoteMonthLimit(), activeRules.get(PeriodType.MONTHLY)));
    }
}
