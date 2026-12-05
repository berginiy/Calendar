package com.example.officebooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.officebooking.common.ApiException;
import com.example.officebooking.remotework.ReportLinks;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ReportLinksTest {

    @Test
    void trimsDropsBlanksAndRemovesDuplicates() {
        List<String> result = ReportLinks.normalize(Arrays.asList(
                " https://jira.example.com/browse/A-1 ", "", null, "https://jira.example.com/browse/A-1",
                "http://example.com/a?b=1"));
        assertThat(result).containsExactly("https://jira.example.com/browse/A-1", "http://example.com/a?b=1");
    }

    @Test
    void emptyInputGivesEmptyList() {
        assertThat(ReportLinks.normalize(null)).isEmpty();
        assertThat(ReportLinks.normalize(List.of())).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"javascript:alert(1)", "ftp://example.com/file", "//example.com", "https://",
            "not a url", "https://example.com/a b", "data:text/html;base64,AAAA"})
    void rejectsNonHttpOrMalformedLinks(String bad) {
        assertThatThrownBy(() -> ReportLinks.normalize(List.of(bad)))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getCode()).isEqualTo("INVALID_LINK");
    }

    @Test
    void rejectsMoreThanTenLinks() {
        List<String> many = new ArrayList<>();
        for (int i = 0; i < 11; i++) many.add("https://example.com/" + i);
        assertThatThrownBy(() -> ReportLinks.normalize(many)).isInstanceOf(ApiException.class);
    }
}
