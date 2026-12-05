package com.example.officebooking.remotework;

import com.example.officebooking.remotework.RemoteWorkDtos.*;
import com.example.officebooking.security.UserPrincipal;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Обзор удалёнки, отчёты и квоты. Путь /api/manager/** дополнительно защищён в SecurityConfig (hasRole MANAGER). */
@RestController
@RequestMapping("/api/manager/remote-work")
public class ManagerRemoteWorkController {
    private static final String DATE = "yyyy-MM-dd";
    private final RemoteWorkService service;

    public ManagerRemoteWorkController(RemoteWorkService service) {
        this.service = service;
    }

    @GetMapping
    public ManagerRemoteDay onDate(@RequestParam @DateTimeFormat(pattern = DATE) LocalDate date) {
        return service.remoteOnDate(date);
    }

    @GetMapping("/reports")
    public List<ManagerReportRow> reports(@RequestParam @DateTimeFormat(pattern = DATE) LocalDate from,
                                          @RequestParam @DateTimeFormat(pattern = DATE) LocalDate to,
                                          @RequestParam(required = false) Long userId) {
        return service.reportsInPeriod(from, to, userId);
    }

    @GetMapping("/quotas")
    public List<UserQuotaRow> quotas() {
        return service.quotaOverview();
    }

    @PutMapping("/quotas/{userId}")
    public UserQuotaRow updateQuota(@AuthenticationPrincipal UserPrincipal me, @PathVariable Long userId,
                                    @Valid @RequestBody QuotaUpdateRequest request) {
        return service.updateQuota(me.id(), userId, request);
    }
}
