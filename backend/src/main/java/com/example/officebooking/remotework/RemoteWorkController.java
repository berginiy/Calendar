package com.example.officebooking.remotework;

import com.example.officebooking.remotework.RemoteWorkDtos.*;
import com.example.officebooking.security.UserPrincipal;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Личная квота и отчёты текущего пользователя. Чужие отчёты через этот контроллер недоступны. */
@RestController
@RequestMapping("/api/remote-work")
public class RemoteWorkController {
    private static final String DATE = "yyyy-MM-dd";
    private final RemoteWorkService service;

    public RemoteWorkController(RemoteWorkService service) {
        this.service = service;
    }

    @GetMapping("/quota")
    public QuotaResponse quota(@AuthenticationPrincipal UserPrincipal me,
                               @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate date) {
        return service.myQuota(me.id(), date);
    }

    @GetMapping("/report")
    public ReportDto report(@AuthenticationPrincipal UserPrincipal me,
                            @RequestParam @DateTimeFormat(pattern = DATE) LocalDate date) {
        return service.myReport(me.id(), date);
    }

    @PostMapping("/report")
    public ResponseEntity<ReportDto> create(@AuthenticationPrincipal UserPrincipal me,
                                            @Valid @RequestBody ReportRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createReport(me.id(), request));
    }

    @PutMapping("/report/{id}")
    public ReportDto update(@AuthenticationPrincipal UserPrincipal me, @PathVariable Long id,
                            @Valid @RequestBody ReportUpdateRequest request) {
        return service.updateReport(me.id(), id, request);
    }
}
