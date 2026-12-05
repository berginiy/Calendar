package com.example.officebooking;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.officebooking.remotework.QuotaPolicy;
import com.example.officebooking.remotework.QuotaPolicy.Source;
import com.example.officebooking.settings.LimitRule;
import org.junit.jupiter.api.Test;

class QuotaPolicyTest {

    private static LimitRule rule(int max, boolean enabled) {
        LimitRule r = new LimitRule();
        r.setMaxDays(max);
        r.setEnabled(enabled);
        return r;
    }

    @Test
    void globalRuleAppliesWhenNoIndividualQuota() {
        var limit = QuotaPolicy.resolve(null, rule(2, true));
        assertThat(limit.max()).isEqualTo(2);
        assertThat(limit.source()).isEqualTo(Source.GLOBAL);
    }

    @Test
    void disabledOrMissingGlobalRuleMeansNoLimit() {
        assertThat(QuotaPolicy.resolve(null, rule(2, false)).max()).isNull();
        assertThat(QuotaPolicy.resolve(null, null).max()).isNull();
        assertThat(QuotaPolicy.resolve(null, null).source()).isEqualTo(Source.NONE);
    }

    @Test
    void individualQuotaAlwaysWinsEvenWhenLowerOrZero() {
        assertThat(QuotaPolicy.resolve(4, rule(1, true)).max()).isEqualTo(4);
        assertThat(QuotaPolicy.resolve(0, rule(3, true)).max()).isZero();
        assertThat(QuotaPolicy.resolve(0, rule(3, true)).source()).isEqualTo(Source.INDIVIDUAL);
    }

    @Test
    void individualQuotaWorksWhenGlobalRuleIsDisabled() {
        assertThat(QuotaPolicy.resolve(3, rule(1, false)).max()).isEqualTo(3);
    }
}
