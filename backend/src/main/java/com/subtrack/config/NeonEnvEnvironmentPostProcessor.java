package com.subtrack.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.Profiles;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Resolves Neon environment variables (.env.local / OS env) into Spring Boot JDBC,
 * direct unpooled Flyway, Object Storage S3, and Realtime configuration.
 */
public class NeonEnvEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        if (environment.acceptsProfiles(Profiles.of("test"))) {
            return;
        }

        Map<String, Object> props = new LinkedHashMap<>();
        Map<String, String> dotEnv = loadLocalEnv();

        String pooledUrl = firstNonBlank(environment.getProperty("DATABASE_URL"), dotEnv.get("DATABASE_URL"));
        String unpooledUrl = firstNonBlank(environment.getProperty("DATABASE_URL_UNPOOLED"), dotEnv.get("DATABASE_URL_UNPOOLED"));
        String explicitJdbc = environment.getProperty("SPRING_DATASOURCE_URL");

        if (isBlank(explicitJdbc) && !isBlank(pooledUrl)) {
            JdbcParts pooled = parsePostgresUri(pooledUrl);
            if (pooled != null) {
                props.put("spring.datasource.url", pooled.jdbcUrl());
                props.put("spring.datasource.username", pooled.username());
                props.put("spring.datasource.password", pooled.password());
                props.put("app.neon.realtime.database", pooled.databaseName());
            }
        } else if (!isBlank(explicitJdbc)) {
            props.put("app.neon.realtime.database", extractDbNameFromJdbc(explicitJdbc));
        }

        if (!isBlank(unpooledUrl)) {
            JdbcParts direct = parsePostgresUri(unpooledUrl);
            if (direct != null) {
                props.put("spring.flyway.url", direct.jdbcUrl());
                props.put("spring.flyway.user", direct.username());
                props.put("spring.flyway.password", direct.password());
            }
        }

        forwardIfPresent(environment, dotEnv, props, "AWS_ACCESS_KEY_ID", "app.neon.storage.access-key-id");
        forwardIfPresent(environment, dotEnv, props, "AWS_SECRET_ACCESS_KEY", "app.neon.storage.secret-access-key");
        forwardIfPresent(environment, dotEnv, props, "AWS_ENDPOINT_URL_S3", "app.neon.storage.endpoint");
        forwardIfPresent(environment, dotEnv, props, "AWS_REGION", "app.neon.storage.region");
        forwardIfPresent(environment, dotEnv, props, "NEON_REALTIME_URL", "app.neon.realtime.url");
        forwardIfPresent(environment, dotEnv, props, "NEON_REALTIME_SECRET", "app.neon.realtime.secret");
        forwardIfPresent(environment, dotEnv, props, "GEMINI_API_KEY", "app.ai.gemini.api-key");
        forwardIfPresent(environment, dotEnv, props, "GEMINI_MODEL", "app.ai.gemini.model");
        forwardIfPresent(environment, dotEnv, props, "GEMINI_FALLBACK_MODEL", "app.ai.gemini.fallback-model");

        if (!props.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("neonEnvConfig", props));
        }
    }

    private static void forwardIfPresent(
            ConfigurableEnvironment env,
            Map<String, String> dotEnv,
            Map<String, Object> target,
            String envKey,
            String springKey
    ) {
        String val = firstNonBlank(env.getProperty(envKey), dotEnv.get(envKey));
        if (!isBlank(val)) {
            target.put(springKey, val);
        }
    }

    private static Map<String, String> loadLocalEnv() {
        Map<String, String> map = new LinkedHashMap<>();
        List<Path> candidates = List.of(
                Path.of(".env.local"),
                Path.of("..", ".env.local"),
                Path.of(".env"),
                Path.of("..", ".env")
        );
        for (Path p : candidates) {
            if (!Files.isRegularFile(p)) continue;
            try {
                for (String line : Files.readAllLines(p, StandardCharsets.UTF_8)) {
                    String trimmed = line.replace("\uFEFF", "").trim();
                    if (trimmed.isEmpty() || trimmed.startsWith("#")) continue;
                    int eq = trimmed.indexOf('=');
                    if (eq <= 0) continue;
                    String key = trimmed.substring(0, eq).trim();
                    String val = trimmed.substring(eq + 1).trim();
                    if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
                        val = val.substring(1, val.length() - 1);
                    }
                    map.putIfAbsent(key, val);
                }
            } catch (IOException ignored) {
                // Ignore unreadable env file
            }
        }
        return map;
    }

    public record JdbcParts(String jdbcUrl, String username, String password, String databaseName) {}

    public static JdbcParts parsePostgresUri(String rawUri) {
        if (isBlank(rawUri)) return null;
        if (rawUri.startsWith("jdbc:")) {
            return new JdbcParts(rawUri, "", "", extractDbNameFromJdbc(rawUri));
        }
        String normalized = rawUri.replaceFirst("^postgres://", "postgresql://");
        URI uri = URI.create(normalized);
        String userInfo = uri.getRawUserInfo();
        String user = "";
        String pass = "";
        if (userInfo != null) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                user = URLDecoder.decode(userInfo.substring(0, colon), StandardCharsets.UTF_8);
                pass = URLDecoder.decode(userInfo.substring(colon + 1), StandardCharsets.UTF_8);
            } else {
                user = URLDecoder.decode(userInfo, StandardCharsets.UTF_8);
            }
        }
        String host = uri.getHost();
        int port = uri.getPort();
        String path = uri.getPath() != null ? uri.getPath() : "/neondb";
        String dbName = path.startsWith("/") ? path.substring(1) : path;
        String query = uri.getRawQuery();
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(host);
        if (port > 0) jdbc.append(':').append(port);
        jdbc.append('/').append(dbName);
        if (!isBlank(query)) {
            jdbc.append('?').append(query);
        }
        return new JdbcParts(jdbc.toString(), user, pass, dbName);
    }

    private static String extractDbNameFromJdbc(String jdbcUrl) {
        int q = jdbcUrl.indexOf('?');
        String base = q >= 0 ? jdbcUrl.substring(0, q) : jdbcUrl;
        int slash = base.lastIndexOf('/');
        return slash >= 0 && slash + 1 < base.length() ? base.substring(slash + 1) : "subtrack";
    }

    private static String firstNonBlank(String a, String b) {
        return !isBlank(a) ? a : (!isBlank(b) ? b : null);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}

