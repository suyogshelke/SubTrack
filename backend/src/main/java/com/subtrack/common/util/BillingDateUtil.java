package com.subtrack.common.util;

import com.subtrack.common.enums.BillingFrequency;

import java.time.LocalDate;
import java.time.YearMonth;

public final class BillingDateUtil {
    private BillingDateUtil() {}

    public static LocalDate addMonthsClamped(LocalDate base, int months, int anchorDay) {
        YearMonth target = YearMonth.from(base).plusMonths(months);
        int clampedDay = Math.min(anchorDay, target.lengthOfMonth());
        return target.atDay(clampedDay);
    }

    public static LocalDate advanceBillingDate(
            LocalDate currentDate,
            BillingFrequency frequency,
            Integer customIntervalDays,
            int anchorDay
    ) {
        return switch (frequency) {
            case WEEKLY -> currentDate.plusWeeks(1);
            case MONTHLY -> addMonthsClamped(currentDate, 1, anchorDay);
            case QUARTERLY -> addMonthsClamped(currentDate, 3, anchorDay);
            case HALF_YEARLY -> addMonthsClamped(currentDate, 6, anchorDay);
            case YEARLY -> addMonthsClamped(currentDate, 12, anchorDay);
            case CUSTOM -> currentDate.plusDays(Math.max(1, customIntervalDays != null ? customIntervalDays : 30));
        };
    }
}

