package com.subtrack.common.response;

import java.time.Instant;
import java.util.Map;

public record ApiError(
        boolean success,
        ErrorBody error,
        Instant timestamp
) {
    public record ErrorBody(
            String code,
            String message,
            Map<String, String> fieldErrors
    ) {}

    public static ApiError of(String code, String message) {
        return new ApiError(false, new ErrorBody(code, message, Map.of()), Instant.now());
    }

    public static ApiError validation(String message, Map<String, String> fieldErrors) {
        return new ApiError(false, new ErrorBody("VALIDATION_ERROR", message, fieldErrors), Instant.now());
    }
}

