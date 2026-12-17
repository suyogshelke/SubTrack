package com.subtrack.config;

import com.subtrack.common.response.ApiResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class RootController {

    @GetMapping("/")
    public ApiResponse<Map<String, String>> root() {
        return ApiResponse.ok(Map.of(
                "service", "SubTrack API v1",
                "status", "UP",
                "health", "/actuator/health",
                "docs", "/swagger-ui.html",
                "plans", "/api/v1/billing/plans"
        ));
    }
}

