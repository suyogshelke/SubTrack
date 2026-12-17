package com.subtrack.calendar.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.repository.SubscriptionRepository;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.List;

@RestController
@RequestMapping("/api/v1/calendar")
public class CalendarController {
    private final SubscriptionRepository subscriptionRepository;

    public CalendarController(SubscriptionRepository subscriptionRepository) {
        this.subscriptionRepository = subscriptionRepository;
    }

    @GetMapping(value = "/export.ics", produces = "text/calendar")
    public ResponseEntity<String> exportIcs(@AuthenticationPrincipal UserPrincipal principal) {
        List<Subscription> subs = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(principal.getUserId())
                .stream()
                .filter(s -> s.getStatus() == SubscriptionStatus.ACTIVE || s.getStatus() == SubscriptionStatus.TRIAL)
                .toList();

        String stamp = DateTimeFormatter.ISO_INSTANT.format(Instant.now()).replaceAll("[-:]", "").split("\\.")[0] + "Z";
        StringBuilder sb = new StringBuilder();
        sb.append("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SubTrack//Smart Renewal Calendar//EN\r\n");
        for (Subscription s : subs) {
            String dt = s.getNextBillingDate().toString().replace("-", "");
            String prefix = s.getStatus() == SubscriptionStatus.TRIAL ? "[Trial Ending] " : "[Renewal] ";
            sb.append("BEGIN:VEVENT\r\n")
              .append("UID:subtrack-").append(s.getId()).append("@subtrack.io\r\n")
              .append("DTSTAMP:").append(stamp).append("\r\n")
              .append("DTSTART;VALUE=DATE:").append(dt).append("\r\n")
              .append("SUMMARY:").append(prefix).append(s.getName()).append(" (").append(s.getAmount()).append(" ").append(s.getCurrency()).append(")\r\n")
              .append("END:VEVENT\r\n");
        }
        sb.append("END:VCALENDAR\r\n");

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=subtrack-renewals.ics")
                .contentType(MediaType.parseMediaType("text/calendar; charset=utf-8"))
                .body(sb.toString());
    }
}

