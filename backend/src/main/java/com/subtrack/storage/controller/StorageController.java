package com.subtrack.storage.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.storage.service.NeonStorageService;
import com.subtrack.storage.service.NeonStorageService.StorageStatusDto;
import com.subtrack.storage.service.NeonStorageService.StoredObjectDto;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/storage")
public class StorageController {
    private final NeonStorageService storageService;

    public StorageController(NeonStorageService storageService) {
        this.storageService = storageService;
    }

    @GetMapping("/status")
    public ApiResponse<StorageStatusDto> status() {
        return ApiResponse.ok(storageService.getStatus());
    }

    @PostMapping(value = "/uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<StoredObjectDto>> upload(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(storageService.uploadUserObject(principal.getUserId(), file)));
    }

    @GetMapping("/uploads")
    public ApiResponse<List<StoredObjectDto>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(storageService.listUserObjects(principal.getUserId()));
    }

    @GetMapping("/presign")
    public ApiResponse<Map<String, String>> presign(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("key") String key
    ) {
        return ApiResponse.ok(Map.of("url", storageService.presignGet(principal.getUserId(), key)));
    }

    @DeleteMapping("/uploads")
    public ApiResponse<Void> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("key") String key
    ) {
        storageService.deleteUserObject(principal.getUserId(), key);
        return ApiResponse.ok(null);
    }
}

