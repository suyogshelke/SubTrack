package com.subtrack.storage.service;

import com.subtrack.common.exception.AppException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.*;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class NeonStorageService {
    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "text/csv",
            "application/csv",
            "application/vnd.ms-excel",
            "text/plain",
            "application/pdf",
            "image/png",
            "image/jpeg"
    );

    private final String bucket;
    private final String endpoint;
    private final String region;
    private final S3Client s3Client;
    private final S3Presigner s3Presigner;

    public NeonStorageService(
            @Value("${app.neon.storage.bucket:uploads}") String bucket,
            @Value("${app.neon.storage.endpoint:}") String endpoint,
            @Value("${app.neon.storage.region:us-east-2}") String region,
            @Value("${app.neon.storage.access-key-id:}") String accessKeyId,
            @Value("${app.neon.storage.secret-access-key:}") String secretAccessKey
    ) {
        this.bucket = bucket;
        this.endpoint = endpoint;
        this.region = region;

        if (endpoint != null && !endpoint.isBlank()
                && accessKeyId != null && !accessKeyId.isBlank()
                && secretAccessKey != null && !secretAccessKey.isBlank()) {
            StaticCredentialsProvider creds = StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(accessKeyId, secretAccessKey));
            URI endpointUri = URI.create(endpoint);
            Region awsRegion = Region.of(region);

            // Neon Object Storage requires forcePathStyle(true)
            this.s3Client = S3Client.builder()
                    .endpointOverride(endpointUri)
                    .region(awsRegion)
                    .credentialsProvider(creds)
                    .forcePathStyle(true)
                    .build();

            this.s3Presigner = S3Presigner.builder()
                    .endpointOverride(endpointUri)
                    .region(awsRegion)
                    .credentialsProvider(creds)
                    .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())
                    .build();
        } else {
            this.s3Client = null;
            this.s3Presigner = null;
        }
    }

    public boolean isConfigured() {
        return s3Client != null && s3Presigner != null;
    }

    public record StorageStatusDto(boolean configured, String bucket, String endpoint, String region) {}
    public record StoredObjectDto(String key, String fileName, long sizeBytes, Instant lastModified, String presignedUrl) {}

    public StorageStatusDto getStatus() {
        return new StorageStatusDto(isConfigured(), bucket, endpoint, region);
    }

    public StoredObjectDto uploadUserObject(UUID userId, MultipartFile file) {
        requireConfigured();
        if (file == null || file.isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file is empty.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new AppException(HttpStatus.BAD_REQUEST, "FILE_TOO_LARGE", "Max upload size is 10 MB.");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "application/octet-stream";
        String originalName = sanitizeName(file.getOriginalFilename());
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)
                && !originalName.toLowerCase().endsWith(".csv")
                && !originalName.toLowerCase().endsWith(".pdf")) {
            throw new AppException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_FILE_TYPE",
                    "Only CSV, PDF, PNG, JPEG, and plain text files are supported.");
        }

        String key = "users/" + userId + "/" + UUID.randomUUID() + "-" + originalName;
        try {
            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucket)
                            .key(key)
                            .contentType(contentType)
                            .build(),
                    RequestBody.fromBytes(file.getBytes())
            );
        } catch (IOException e) {
            throw new AppException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_READ_ERROR", "Unable to read upload bytes.");
        }

        return new StoredObjectDto(key, originalName, file.getSize(), Instant.now(), presignGet(userId, key));
    }

    public List<StoredObjectDto> listUserObjects(UUID userId) {
        requireConfigured();
        String prefix = "users/" + userId + "/";
        ListObjectsV2Response res = s3Client.listObjectsV2(ListObjectsV2Request.builder()
                .bucket(bucket)
                .prefix(prefix)
                .maxKeys(50)
                .build());

        return res.contents().stream()
                .map(obj -> new StoredObjectDto(
                        obj.key(),
                        extractFileName(obj.key()),
                        obj.size() != null ? obj.size() : 0L,
                        obj.lastModified(),
                        presignGet(userId, obj.key())
                ))
                .toList();
    }

    public String presignGet(UUID userId, String key) {
        requireConfigured();
        String expectedPrefix = "users/" + userId + "/";
        if (key == null || !key.startsWith(expectedPrefix)) {
            throw new AppException(HttpStatus.FORBIDDEN, "STORAGE_ACCESS_DENIED", "Object key outside user scope.");
        }
        GetObjectPresignRequest req = GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofHours(1))
                .getObjectRequest(GetObjectRequest.builder().bucket(bucket).key(key).build())
                .build();
        return s3Presigner.presignGetObject(req).url().toString();
    }

    public void deleteUserObject(UUID userId, String key) {
        requireConfigured();
        String expectedPrefix = "users/" + userId + "/";
        if (key == null || !key.startsWith(expectedPrefix)) {
            throw new AppException(HttpStatus.FORBIDDEN, "STORAGE_ACCESS_DENIED", "Object key outside user scope.");
        }
        s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
    }

    private void requireConfigured() {
        if (!isConfigured()) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_NOT_CONFIGURED",
                    "Neon Object Storage credentials are not configured.");
        }
    }

    private static String sanitizeName(String raw) {
        String name = (raw == null || raw.isBlank()) ? "upload.bin" : raw.trim();
        name = name.replaceAll("[^a-zA-Z0-9._-]", "_");
        return name.length() > 80 ? name.substring(name.length() - 80) : name;
    }

    private static String extractFileName(String key) {
        int slash = key.lastIndexOf('/');
        String tail = slash >= 0 ? key.substring(slash + 1) : key;
        return tail.length() > 37 && tail.charAt(36) == '-' ? tail.substring(37) : tail;
    }
}

