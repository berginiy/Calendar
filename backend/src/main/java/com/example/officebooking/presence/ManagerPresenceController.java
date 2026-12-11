package com.example.officebooking.presence;

import com.example.officebooking.presence.PresenceDtos.PresenceMarkDto;
import com.example.officebooking.presence.PresenceDtos.SetPresenceRequest;
import com.example.officebooking.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Отметка присутствия за сотрудника. Путь /api/manager/** защищён в SecurityConfig (только MANAGER). */
@RestController
@RequestMapping("/api/manager/presence")
public class ManagerPresenceController {
    private final PresenceService service;

    public ManagerPresenceController(PresenceService service) {
        this.service = service;
    }

    @PutMapping
    public PresenceMarkDto set(@AuthenticationPrincipal UserPrincipal me, @Valid @RequestBody SetPresenceRequest req) {
        return service.setByManager(me, req.userId(), req.date(), req.status());
    }
}
