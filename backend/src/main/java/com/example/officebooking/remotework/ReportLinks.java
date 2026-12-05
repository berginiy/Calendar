package com.example.officebooking.remotework;

import com.example.officebooking.common.ApiException;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Проверка и нормализация ссылок отчёта. Допускаются только http/https — это защищает от ссылок javascript:. */
public final class ReportLinks {
    public static final int MAX_LINKS = 10;
    public static final int MAX_LENGTH = 500;

    private ReportLinks() {}

    public static List<String> normalize(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        Set<String> unique = new LinkedHashSet<>();
        for (String item : raw) {
            if (item == null || item.isBlank()) {
                continue;
            }
            String link = item.trim();
            if (link.length() > MAX_LENGTH) {
                throw invalid("Ссылка длиннее " + MAX_LENGTH + " символов");
            }
            if (!isHttpUrl(link)) {
                throw invalid("Некорректная ссылка: допустимы только адреса http:// и https://");
            }
            unique.add(link);
        }
        if (unique.size() > MAX_LINKS) {
            throw invalid("Можно добавить не более " + MAX_LINKS + " ссылок");
        }
        return new ArrayList<>(unique);
    }

    public static boolean isHttpUrl(String value) {
        if (value == null || value.chars().anyMatch(c -> Character.isWhitespace(c) || Character.isISOControl(c))) {
            return false;
        }
        try {
            URI uri = new URI(value);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            return (scheme.equals("http") || scheme.equals("https")) && uri.getHost() != null && !uri.getHost().isBlank();
        } catch (Exception e) {
            return false;
        }
    }

    private static ApiException invalid(String message) {
        return ApiException.badRequest("INVALID_LINK", message);
    }
}
