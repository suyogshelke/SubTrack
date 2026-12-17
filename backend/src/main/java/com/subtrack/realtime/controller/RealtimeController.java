package com.subtrack.realtime.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.realtime.service.NeonRealtimeService;
import com.subtrack.realtime.service.NeonRealtimeService.RealtimeStatusDto;
import com.subtrack.realtime.service.NeonRealtimeService.SealedLiveQueryDto;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/realtime")
public class RealtimeController {
    private final NeonRealtimeService realtimeService;

    public RealtimeController(NeonRealtimeService realtimeService) {
        this.realtimeService = realtimeService;
    }

    @GetMapping("/status")
    public ApiResponse<RealtimeStatusDto> status() {
        return ApiResponse.ok(realtimeService.getStatus());
    }

    @PostMapping("/subscriptions/live")
    public ApiResponse<SealedLiveQueryDto> sealSubscriptions(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(realtimeService.sealUserSubscriptionsQuery(principal.getUserId()));
    }

    @PostMapping("/notifications/live")
    public ApiResponse<SealedLiveQueryDto> sealNotifications(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(realtimeService.sealUserNotificationsQuery(principal.getUserId()));
    }
}

