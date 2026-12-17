package com.subtrack.discovery.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.discovery.dto.DiscoveryDtos.*;
import com.subtrack.discovery.service.DiscoveryService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/discovery")
public class DiscoveryController {
    private final DiscoveryService discoveryService;

    public DiscoveryController(DiscoveryService discoveryService) {
        this.discoveryService = discoveryService;
    }

    @PostMapping("/search")
    public ApiResponse<DiscoverySearchResponse> search(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody DiscoverySearchRequest req
    ) {
        return ApiResponse.ok(discoveryService.search(principal.getUserId(), req));
    }

    @PostMapping("/scan-text")
    public ApiResponse<ScanTextResponse> scanText(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ScanTextRequest req
    ) {
        return ApiResponse.ok(discoveryService.scanText(principal.getUserId(), req));
    }

    @PostMapping("/import")
    public ApiResponse<DiscoveryImportResponse> importSelections(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody DiscoveryImportRequest req,
            HttpServletRequest httpReq
    ) {
        return ApiResponse.ok(discoveryService.importSelections(principal.getUserId(), req, httpReq.getRemoteAddr()));
    }
}

