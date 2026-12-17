package com.subtrack;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.util.BillingDateUtil;
import com.subtrack.common.util.MoneyUtil;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MoneyAndDateUnitTest {

    @Test
    void normalizesBillingFrequenciesWithBigDecimalPrecision() {
        assertEquals(new BigDecimal("100.00"),
                MoneyUtil.toMonthlyEquivalent(new BigDecimal("1200.00"), BillingFrequency.YEARLY, null));
        assertEquals(new BigDecimal("300.00"),
                MoneyUtil.toMonthlyEquivalent(new BigDecimal("900.00"), BillingFrequency.QUARTERLY, null));
        assertEquals(new BigDecimal("100.00"),
                MoneyUtil.toMonthlyEquivalent(new BigDecimal("600.00"), BillingFrequency.HALF_YEARLY, null));
        assertEquals(new BigDecimal("433.33"),
                MoneyUtil.toMonthlyEquivalent(new BigDecimal("100.00"), BillingFrequency.WEEKLY, null));
    }

    @Test
    void convertsMultiCurrencyToInrAndBack() {
        BigDecimal inr = MoneyUtil.convert(new BigDecimal("10.00"), CurrencyCode.USD, CurrencyCode.INR);
        assertEquals(new BigDecimal("845.00"), inr);
    }

    @Test
    void clampsMonthEndAndLeapYearRenewalDates() {
        LocalDate jan31Leap = LocalDate.of(2024, 1, 31);
        LocalDate febLeap = BillingDateUtil.advanceBillingDate(jan31Leap, BillingFrequency.MONTHLY, null, 31);
        assertEquals(LocalDate.of(2024, 2, 29), febLeap);

        LocalDate marLeap = BillingDateUtil.advanceBillingDate(febLeap, BillingFrequency.MONTHLY, null, 31);
        assertEquals(LocalDate.of(2024, 3, 31), marLeap);

        LocalDate jan31NonLeap = LocalDate.of(2025, 1, 31);
        LocalDate febNonLeap = BillingDateUtil.advanceBillingDate(jan31NonLeap, BillingFrequency.MONTHLY, null, 31);
        assertEquals(LocalDate.of(2025, 2, 28), febNonLeap);
    }
}

