package com.example.officebooking.remotework;

import com.example.officebooking.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Текстовый отчёт сотрудника по удалённому дню: один на сотрудника и дату. */
@Entity
@Table(name = "remote_work_reports")
@Getter
@Setter
@NoArgsConstructor
public class RemoteWorkReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "report_date", nullable = false)
    private LocalDate reportDate;

    @Column(name = "report_text", nullable = false, columnDefinition = "text")
    private String text;

    /** http(s)-ссылки, по одной в строке. */
    @Column(nullable = false, columnDefinition = "text")
    private String links = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public List<String> linkList() {
        if (links == null || links.isBlank()) {
            return List.of();
        }
        return Arrays.stream(links.split("\n")).filter(l -> !l.isBlank()).toList();
    }
}
