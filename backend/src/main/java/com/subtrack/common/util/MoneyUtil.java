package com.subtrack.common.util;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CurrencyCode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;

public final class MoneyUtil {
    private static final Map<CurrencyCode, BigDecimal> INR_PER_UNIT = Map.of(
            CurrencyCode.INR, BigDecimal.ONE,
            CurrencyCode.USD, new BigDecimal("84.5000"),
            CurrencyCode.EUR, new BigDecimal("91.2000"),
            CurrencyCode.GBP, new BigDecimal("107.4000")
    );

    private static final BigDecimal WEEKS_PER_YEAR = new BigDecimal("52");
    private static final BigDecimal MONTHS_PER_YEAR = new BigDecimal("12");
    private static final BigDecimal AVG_DAYS_PER_MONTH = new BigDecimal("30.4375");

    private MoneyUtil() {}

    public static BigDecimal scale2(BigDecimal value) {
        return value == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : value.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal convert(BigDecimal amount, CurrencyCode from, CurrencyCode to) {
        if (amount == null) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (from == to) return scale2(amount);
        BigDecimal inInr = amount.multiply(INR_PER_UNIT.get(from));
        return inInr.divide(INR_PER_UNIT.get(to), 2, RoundingMode.HALF_UP);
    }

    public static BigDecimal toMonthlyEquivalent(
            BigDecimal amount,
            BillingFrequency frequency,
            Integer customIntervalDays
    ) {
        if (amount == null) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        return switch (frequency) {
            case WEEKLY -> amount.multiply(WEEKS_PER_YEAR)
                    .divide(MONTHS_PER_YEAR, 2, RoundingMode.HALF_UP);
            case MONTHLY -> scale2(amount);
            case QUARTERLY -> amount.divide(BigDecimal.valueOf(3), 2, RoundingMode.HALF_UP);
            case HALF_YEARLY -> amount.divide(BigDecimal.valueOf(6), 2, RoundingMode.HALF_UP);
            case YEARLY -> amount.divide(MONTHS_PER_YEAR, 2, RoundingMode.HALF_UP);
            case CUSTOM -> {
                int days = (customIntervalDays != null && customIntervalDays > 0) ? customIntervalDays : 30;
                yield amount.multiply(AVG_DAYS_PER_MONTH)
                        .divide(BigDecimal.valueOf(days), 2, RoundingMode.HALF_UP);
            }
        };
    }

    public static BigDecimal toAnnualEquivalent(
            BigDecimal amount,
            BillingFrequency frequency,
            Integer customIntervalDays
    ) {
        return scale2(toMonthlyEquivalent(amount, frequency, customIntervalDays).multiply(MONTHS_PER_YEAR));
    }
}

