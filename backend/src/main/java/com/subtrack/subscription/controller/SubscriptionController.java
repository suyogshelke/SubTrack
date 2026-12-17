package com.subtrack.subscription.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.category.entity.Category;
import com.subtrack.category.repository.CategoryRepository;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.subscription.dto.SubscriptionDtos.*;
import com.subtrack.subscription.service.SubscriptionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class SubscriptionController {
    private final SubscriptionService subscriptionService;
    private final CategoryRepository categoryRepository;

    public SubscriptionController(SubscriptionService subscriptionService, CategoryRepository categoryRepository) {
        this.subscriptionService = subscriptionService;
        this.categoryRepository = categoryRepository;
    }

    @GetMapping("/categories")
    public ApiResponse<List<Category>> listCategories() {
        return ApiResponse.ok(categoryRepository.findAll());
    }

    @GetMapping("/subscriptions")
    public ApiResponse<List<SubscriptionResponse>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(subscriptionService.listUserSubscriptions(principal.getUserId()));
    }

    @PostMapping("/subscriptions")
    public ResponseEntity<ApiResponse<SubscriptionResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SubscriptionRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(subscriptionService.create(principal.getUserId(), req)));
    }

    @PostMapping("/subscriptions/import-batch")
    public ResponseEntity<ApiResponse<List<SubscriptionResponse>>> importBatch(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody List<SubscriptionRequest> requests
    ) {
        List<SubscriptionResponse> created = requests.stream()
                .map(r -> subscriptionService.create(principal.getUserId(), r))
                .toList();
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created));
    }

    @PutMapping("/subscriptions/{id}")
    public ApiResponse<SubscriptionResponse> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody SubscriptionRequest req
    ) {
        return ApiResponse.ok(subscriptionService.update(principal.getUserId(), id, req));
    }

    @PatchMapping("/subscriptions/{id}/pause")
    public ApiResponse<SubscriptionResponse> pause(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ApiResponse.ok(subscriptionService.updateStatus(principal.getUserId(), id, SubscriptionStatus.PAUSED));
    }

    @PatchMapping("/subscriptions/{id}/resume")
    public ApiResponse<SubscriptionResponse> resume(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ApiResponse.ok(subscriptionService.updateStatus(principal.getUserId(), id, SubscriptionStatus.ACTIVE));
    }

    @PatchMapping("/subscriptions/{id}/cancel")
    public ApiResponse<SubscriptionResponse> cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ApiResponse.ok(subscriptionService.updateStatus(principal.getUserId(), id, SubscriptionStatus.CANCELLED));
    }

    @DeleteMapping("/subscriptions/{id}")
    public ApiResponse<Void> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        subscriptionService.delete(principal.getUserId(), id);
        return ApiResponse.ok(null);
    }
}

