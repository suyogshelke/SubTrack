package com.subtrack.payment.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.payment.entity.Payment;
import com.subtrack.payment.repository.PaymentRepository;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.repository.SubscriptionRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {
    private final PaymentRepository paymentRepository;
    private final SubscriptionRepository subscriptionRepository;

    public PaymentController(PaymentRepository paymentRepository, SubscriptionRepository subscriptionRepository) {
        this.paymentRepository = paymentRepository;
        this.subscriptionRepository = subscriptionRepository;
    }

    public record LogPaymentRequest(
            @NotNull UUID subscriptionId,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull CurrencyCode currency,
            @NotNull LocalDate paymentDate,
            @NotBlank String reference
    ) {}

    @GetMapping
    public ApiResponse<List<Payment>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(paymentRepository.findByUserIdOrderByPaymentDateDesc(principal.getUserId()));
    }

    @GetMapping("/upcoming")
    public ApiResponse<List<Subscription>> upcoming(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "14") int days
    ) {
        LocalDate today = LocalDate.now();
        LocalDate end = today.plusDays(Math.max(1, Math.min(90, days)));
        List<Subscription> due = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(principal.getUserId())
                .stream()
                .filter(s -> s.getStatus().name().equals("ACTIVE") || s.getStatus().name().equals("TRIAL"))
                .filter(s -> !s.getNextBillingDate().isBefore(today) && !s.getNextBillingDate().isAfter(end))
                .toList();
        return ApiResponse.ok(due);
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Payment>> logPayment(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody LogPaymentRequest req
    ) {
        Subscription sub = subscriptionRepository.findByIdAndUserId(req.subscriptionId(), principal.getUserId())
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "SUBSCRIPTION_NOT_FOUND", "Subscription not found."));

        Payment p = new Payment();
        p.setId(UUID.randomUUID());
        p.setSubscriptionId(sub.getId());
        p.setUserId(principal.getUserId());
        p.setSubscriptionName(sub.getName());
        p.setAmount(req.amount());
        p.setCurrency(req.currency());
        p.setPaymentDate(req.paymentDate());
        p.setStatus("PAID");
        p.setReference(req.reference().trim());
        p.setCreatedAt(Instant.now());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(paymentRepository.save(p)));
    }
}

