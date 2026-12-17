package com.subtrack.discovery.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.subtrack.ai.service.GeminiClientService;
import com.subtrack.common.enums.*;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.util.BillingDateUtil;
import com.subtrack.contract.entity.Contract;
import com.subtrack.contract.repository.ContractRepository;
import com.subtrack.discovery.dto.DiscoveryDtos.*;
import com.subtrack.discovery.entity.DiscoveredSubscription;
import com.subtrack.discovery.repository.DiscoveredSubscriptionRepository;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.entity.LicenseAssignment;
import com.subtrack.license.repository.BusinessLicenseRepository;
import com.subtrack.license.repository.LicenseAssignmentRepository;
import com.subtrack.license.service.LicenseService;
import com.subtrack.organization.entity.Department;
import com.subtrack.organization.entity.Organization;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.repository.DepartmentRepository;
import com.subtrack.organization.repository.OrganizationMemberRepository;
import com.subtrack.organization.repository.OrganizationRepository;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import com.subtrack.subscription.dto.SubscriptionDtos.SubscriptionRequest;
import com.subtrack.subscription.dto.SubscriptionDtos.SubscriptionResponse;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.repository.SubscriptionRepository;
import com.subtrack.subscription.service.SubscriptionService;
import com.subtrack.user.entity.User;
import com.subtrack.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class DiscoveryService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern AMOUNT_INR_PATTERN = Pattern.compile("(?:₹|rs\\.?|inr)\\s*([0-9]+(?:\\.[0-9]{1,2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern AMOUNT_USD_PATTERN = Pattern.compile("\\$\\s*([0-9]+(?:\\.[0-9]{1,2})?)");
    private static final Pattern PLAIN_AMOUNT_PATTERN = Pattern.compile("\\b([1-9][0-9]{1,5}(?:\\.[0-9]{1,2})?)\\b");

    private static final Map<CapabilityGroup, String> CATEGORY_BY_GROUP = Map.ofEntries(
            Map.entry(CapabilityGroup.VIDEO_STREAMING, "cat-entertainment"),
            Map.entry(CapabilityGroup.MUSIC_STREAMING, "cat-music"),
            Map.entry(CapabilityGroup.CLOUD_STORAGE, "cat-cloud"),
            Map.entry(CapabilityGroup.DESIGN_SUITE, "cat-design"),
            Map.entry(CapabilityGroup.DEV_PLATFORM, "cat-developer"),
            Map.entry(CapabilityGroup.AI_COPILOT, "cat-ai"),
            Map.entry(CapabilityGroup.PRODUCTIVITY_SUITE, "cat-productivity"),
            Map.entry(CapabilityGroup.TEAM_CHAT, "cat-productivity"),
            Map.entry(CapabilityGroup.FITNESS_WELLNESS, "cat-fitness"),
            Map.entry(CapabilityGroup.SECURITY_VPN, "cat-productivity"),
            Map.entry(CapabilityGroup.CRM_REVENUE, "cat-productivity"),
            Map.entry(CapabilityGroup.OTHER, "cat-productivity")
    );

    private record BrandRule(
            List<String> keywords,
            String serviceName,
            String provider,
            String categorySlug,
            CapabilityGroup capabilityGroup,
            String defaultAmount,
            CurrencyCode currency,
            BillingFrequency frequency,
            String sourceLabel
    ) {}

    private static final List<BrandRule> KNOWN_BRANDS = List.of(
            new BrandRule(List.of("jiohotstar", "jio hotstar", "disney+ hotstar", "hotstar"), "JioHotstar (Disney+ Hotstar)", "Reliance Jio / Hotstar", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "399.00", CurrencyCode.INR, BillingFrequency.QUARTERLY, "Telecom Recharge / OTT Alert"),
            new BrandRule(List.of("jiofiber", "jio fiber", "jio postpaid", "jio airfiber"), "JioFiber / Telecom Plan", "Reliance Jio", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "999.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Telecom Billing Match"),
            new BrandRule(List.of("airtel"), "Airtel Black / Xstream", "Bharti Airtel", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "699.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Telecom Billing Match"),
            new BrandRule(List.of("google one", "google storage"), "Google One", "Google", "cat-cloud", CapabilityGroup.CLOUD_STORAGE, "130.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Google Billing Receipt"),
            new BrandRule(List.of("canva pro", "canva"), "Canva Pro", "Canva", "cat-design", CapabilityGroup.DESIGN_SUITE, "499.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Subscription Receipt"),
            new BrandRule(List.of("netflix"), "Netflix", "Netflix", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "649.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Subscription Receipt"),
            new BrandRule(List.of("spotify"), "Spotify Premium", "Spotify", "cat-music", CapabilityGroup.MUSIC_STREAMING, "119.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Subscription Receipt"),
            new BrandRule(List.of("youtube premium", "yt music"), "YouTube Premium", "Google", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "149.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Subscription Receipt"),
            new BrandRule(List.of("amazon prime", "prime video"), "Amazon Prime", "Amazon", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "1499.00", CurrencyCode.INR, BillingFrequency.YEARLY, "Subscription Receipt"),
            new BrandRule(List.of("chatgpt", "openai"), "ChatGPT Plus", "OpenAI", "cat-ai", CapabilityGroup.AI_COPILOT, "20.00", CurrencyCode.USD, BillingFrequency.MONTHLY, "AI Subscription Receipt"),
            new BrandRule(List.of("apple one"), "Apple One", "Apple", "cat-music", CapabilityGroup.MUSIC_STREAMING, "195.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Apple Receipt"),
            new BrandRule(List.of("icloud"), "Apple iCloud+", "Apple", "cat-cloud", CapabilityGroup.CLOUD_STORAGE, "75.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Apple Receipt"),
            new BrandRule(List.of("microsoft 365", "office 365"), "Microsoft 365", "Microsoft", "cat-productivity", CapabilityGroup.PRODUCTIVITY_SUITE, "489.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Microsoft Invoice"),
            new BrandRule(List.of("slack"), "Slack Business+", "Slack", "cat-productivity", CapabilityGroup.TEAM_CHAT, "12.50", CurrencyCode.USD, BillingFrequency.MONTHLY, "SaaS Invoice"),
            new BrandRule(List.of("figma"), "Figma Professional", "Figma", "cat-design", CapabilityGroup.DESIGN_SUITE, "15.00", CurrencyCode.USD, BillingFrequency.MONTHLY, "SaaS Invoice"),
            new BrandRule(List.of("github"), "GitHub Pro / Team", "GitHub", "cat-developer", CapabilityGroup.DEV_PLATFORM, "4.00", CurrencyCode.USD, BillingFrequency.MONTHLY, "Developer Billing"),
            new BrandRule(List.of("zoom"), "Zoom Workplace", "Zoom", "cat-productivity", CapabilityGroup.PRODUCTIVITY_SUITE, "1300.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "SaaS Invoice"),
            new BrandRule(List.of("notion"), "Notion Plus", "Notion", "cat-productivity", CapabilityGroup.PRODUCTIVITY_SUITE, "10.00", CurrencyCode.USD, BillingFrequency.MONTHLY, "SaaS Invoice"),
            new BrandRule(List.of("adobe"), "Adobe Creative Cloud", "Adobe", "cat-design", CapabilityGroup.DESIGN_SUITE, "1675.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Adobe Invoice"),
            new BrandRule(List.of("cult.fit", "cultfit", "cure.fit"), "Cult.fit Membership", "Cure.fit", "cat-fitness", CapabilityGroup.FITNESS_WELLNESS, "1499.00", CurrencyCode.INR, BillingFrequency.MONTHLY, "Membership Receipt")
    );

    private static final String SCAN_SYSTEM_PROMPT = """
            You are an accurate financial receipt and SMS extractor for SubTrack.
            Extract ONLY recurring subscriptions, SaaS tools, or telecom-bundled OTT memberships EXPLICITLY mentioned inside RECEIPT_TEXT.
            STRICT RULES:
            1. NEVER invent, guess, or add services that do NOT appear in RECEIPT_TEXT.
            2. If RECEIPT_TEXT describes a telecom recharge bonus (e.g. Jio 399 recharge claiming JioHotstar), extract the bundled service (e.g. "JioHotstar (via Jio Recharge)") with the exact mentioned recharge/plan price if present.
            3. If no subscription is present in RECEIPT_TEXT, return {"items":[]}.
            4. Return valid JSON ONLY with schema:
               {
                 "items": [
                   {
                     "serviceName": "Exact service name",
                     "provider": "Provider/Company name",
                     "capabilityGroup": "VIDEO_STREAMING | MUSIC_STREAMING | CLOUD_STORAGE | DESIGN_SUITE | DEV_PLATFORM | AI_COPILOT | PRODUCTIVITY_SUITE | TEAM_CHAT | FITNESS_WELLNESS | SECURITY_VPN | CRM_REVENUE | OTHER",
                     "amount": 399.00,
                     "currency": "INR | USD | EUR | GBP",
                     "billingFrequency": "WEEKLY | MONTHLY | QUARTERLY | HALF_YEARLY | YEARLY | CUSTOM",
                     "customIntervalDays": null,
                     "status": "ACTIVE | TRIAL",
                     "paymentMethodLabel": "Extracted payment/recharge label",
                     "notes": "Short evidence note referencing the scanned text"
                   }
                 ]
               }
            """;

    private final DiscoveredSubscriptionRepository discoveredRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final SubscriptionService subscriptionService;
    private final BusinessLicenseRepository licenseRepository;
    private final LicenseAssignmentRepository assignmentRepository;
    private final ContractRepository contractRepository;
    private final LicenseService licenseService;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final DepartmentRepository departmentRepository;
    private final OrganizationAuthorizationService authzService;
    private final UserRepository userRepository;
    private final GeminiClientService geminiClientService;

    public DiscoveryService(
            DiscoveredSubscriptionRepository discoveredRepository,
            SubscriptionRepository subscriptionRepository,
            SubscriptionService subscriptionService,
            BusinessLicenseRepository licenseRepository,
            LicenseAssignmentRepository assignmentRepository,
            ContractRepository contractRepository,
            LicenseService licenseService,
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository memberRepository,
            DepartmentRepository departmentRepository,
            OrganizationAuthorizationService authzService,
            UserRepository userRepository,
            GeminiClientService geminiClientService
    ) {
        this.discoveredRepository = discoveredRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.subscriptionService = subscriptionService;
        this.licenseRepository = licenseRepository;
        this.assignmentRepository = assignmentRepository;
        this.contractRepository = contractRepository;
        this.licenseService = licenseService;
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.departmentRepository = departmentRepository;
        this.authzService = authzService;
        this.userRepository = userRepository;
        this.geminiClientService = geminiClientService;
    }

    public record NormalizedIdentifier(String lookupType, String lookupValue) {}

    public static NormalizedIdentifier parseIdentifier(String rawInput) {
        if (rawInput == null || rawInput.isBlank()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_IDENTIFIER",
                    "Enter an email ID or mobile number to search subscriptions.");
        }
        String trimmed = rawInput.trim();
        if (trimmed.contains("@")) {
            if (!EMAIL_PATTERN.matcher(trimmed).matches()) {
                throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL",
                        "Enter a valid email address (e.g. name@domain.com).");
            }
            return new NormalizedIdentifier("EMAIL", trimmed.toLowerCase(Locale.ROOT));
        }

        String mobile = normalizeMobileOrNull(trimmed);
        if (mobile == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_MOBILE",
                    "Enter a valid mobile number (7 to 15 digits) or email ID.");
        }
        return new NormalizedIdentifier("MOBILE", mobile);
    }

    public static String normalizeMobileOrNull(String rawPhone) {
        if (rawPhone == null || rawPhone.isBlank()) return null;
        String cleaned = rawPhone.trim().replaceAll("[\\s\\-().]", "");
        if (cleaned.startsWith("+")) {
            cleaned = cleaned.substring(1);
        }
        if (!cleaned.matches("\\d{7,15}")) {
            return null;
        }
        if (cleaned.length() == 10 && cleaned.matches("[6-9]\\d{9}")) {
            return "+91" + cleaned;
        }
        return "+" + cleaned;
    }

    @Transactional(readOnly = true)
    public DiscoverySearchResponse search(UUID userId, DiscoverySearchRequest req) {
        NormalizedIdentifier id = parseIdentifier(req.query());
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        List<Subscription> userSubs = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        Map<String, DiscoveredItemDto> deduplicated = new LinkedHashMap<>();

        // 1. Real Personal Subscriptions linked to this exact Email or Mobile
        boolean matchesUserPrimaryEmail = "EMAIL".equals(id.lookupType())
                && user.getEmail().equalsIgnoreCase(id.lookupValue());
        String rawPhoneDigits = "MOBILE".equals(id.lookupType()) && id.lookupValue().length() > 10
                ? id.lookupValue().substring(id.lookupValue().length() - 10)
                : id.lookupValue();

        for (Subscription sub : userSubs) {
            if (sub.getStatus() == SubscriptionStatus.CANCELLED || sub.getStatus() == SubscriptionStatus.EXPIRED) {
                continue;
            }
            boolean matched = false;
            String sourceLabel = "Account Subscription";
            if ("EMAIL".equals(id.lookupType())) {
                if (id.lookupValue().equalsIgnoreCase(sub.getLinkedEmail())) {
                    matched = true;
                    sourceLabel = "Linked to " + id.lookupValue();
                } else if (sub.getLinkedEmail() == null && sub.getLinkedPhone() == null && matchesUserPrimaryEmail) {
                    matched = true;
                    sourceLabel = "Primary Account (" + user.getEmail() + ")";
                } else if (sub.getNotes() != null && sub.getNotes().toLowerCase(Locale.ROOT).contains(id.lookupValue())) {
                    matched = true;
                    sourceLabel = "Matched Note · " + id.lookupValue();
                }
            } else {
                String normalizedSubPhone = normalizeMobileOrNull(sub.getLinkedPhone());
                if (id.lookupValue().equals(normalizedSubPhone)) {
                    matched = true;
                    sourceLabel = "Linked to " + id.lookupValue();
                } else if (sub.getNotes() != null && (sub.getNotes().contains(id.lookupValue())
                        || (rawPhoneDigits.length() >= 7 && sub.getNotes().contains(rawPhoneDigits)))) {
                    matched = true;
                    sourceLabel = "Matched Note · " + id.lookupValue();
                }
            }
            if (!matched) continue;

            deduplicated.putIfAbsent(
                    normalizeKey(sub.getProvider(), sub.getName()),
                    new DiscoveredItemDto(
                            sub.getId(),
                            sub.getName(),
                            sub.getProvider(),
                            CATEGORY_BY_GROUP.getOrDefault(sub.getCapabilityGroup(), "cat-productivity"),
                            sub.getCapabilityGroup(),
                            sub.getAmount(),
                            sub.getCurrency(),
                            sub.getBillingFrequency(),
                            sub.getCustomIntervalDays(),
                            sub.getNextBillingDate(),
                            sub.getStatus(),
                            sub.getPaymentMethodLabel(),
                            sourceLabel,
                            "PERSONAL",
                            1,
                            sub.getNotes(),
                            id.lookupValue(),
                            true,
                            false
                    )
            );
        }

        // 2. Real Scanned Receipts saved by this user under discovered_subscriptions
        List<DiscoveredSubscription> userReceipts = discoveredRepository
                .findByOwnerUserIdAndLookupTypeAndLookupValueOrderByServiceNameAsc(userId, id.lookupType(), id.lookupValue());
        Set<String> personalKeys = userSubs.stream()
                .filter(s -> s.getStatus() != SubscriptionStatus.CANCELLED)
                .map(s -> normalizeKey(s.getProvider(), s.getName()))
                .collect(Collectors.toSet());

        for (DiscoveredSubscription d : userReceipts) {
            String k = normalizeKey(d.getProviderName(), d.getServiceName());
            deduplicated.putIfAbsent(k, new DiscoveredItemDto(
                    d.getId(),
                    d.getServiceName(),
                    d.getProviderName(),
                    d.getCategorySlug(),
                    d.getCapabilityGroup(),
                    d.getAmount(),
                    d.getCurrency(),
                    d.getBillingFrequency(),
                    null,
                    normalizeFutureDate(d.getNextBillingDate(), d.getBillingFrequency()),
                    d.getStatus(),
                    d.getPaymentMethodLabel(),
                    d.getSourceLabel(),
                    d.getTargetScope(),
                    d.getSuggestedSeats(),
                    d.getNotes(),
                    id.lookupValue(),
                    personalKeys.contains(k),
                    false
            ));
        }

        // 3. Real Business Organization Assignments & Vendor Contracts matching Email
        if ("EMAIL".equals(id.lookupType())) {
            collectOrgDirectoryMatches(userId, req.organizationId(), id.lookupValue(), personalKeys, deduplicated);
        }

        List<DiscoveredItemDto> results = new ArrayList<>(deduplicated.values());
        int alreadyCount = (int) results.stream().filter(DiscoveredItemDto::alreadyTrackedPersonal).count();
        String note = results.isEmpty()
                ? "No active subscriptions linked to " + id.lookupValue() + " were found in your SubTrack account or organization directory. SubTrack never fabricates services — scan a real Jio/telecom SMS, email receipt, or bank CSV below to add your actual subscriptions."
                : "Found " + results.size() + " verified active subscription(s) linked to " + id.lookupValue() + " in your SubTrack records.";

        return new DiscoverySearchResponse(
                id.lookupValue(),
                id.lookupType(),
                results.size(),
                alreadyCount,
                note,
                results
        );
    }

    public ScanTextResponse scanText(UUID userId, ScanTextRequest req) {
        String text = req.text().trim();
        NormalizedIdentifier linked = null;
        if (req.linkedIdentifier() != null && !req.linkedIdentifier().isBlank()) {
            linked = parseIdentifier(req.linkedIdentifier());
        }
        String linkedVal = linked != null ? linked.lookupValue() : null;
        String linkedType = linked != null ? linked.lookupType() : "UNSPECIFIED";

        List<Subscription> existing = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        Set<String> personalNames = existing.stream()
                .filter(s -> s.getStatus() != SubscriptionStatus.CANCELLED)
                .map(s -> s.getName().trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());

        List<DiscoveredItemDto> parsed = List.of();
        String extractor = "deterministic_receipt_parser";

        if (geminiClientService.isConfigured()) {
            Optional<GeminiClientService.RawJsonResult> aiRes = geminiClientService.generateRawJson(
                    SCAN_SYSTEM_PROMPT,
                    "RECEIPT_TEXT:\n" + text
            );
            if (aiRes.isPresent()) {
                parsed = filterAiExtractedAgainstText(aiRes.get().root(), text, linkedVal, personalNames);
                extractor = "gemini:" + aiRes.get().modelUsed();
            }
        }

        if (parsed.isEmpty()) {
            parsed = parseTextDeterministically(text, linkedVal, personalNames);
        }

        String note = parsed.isEmpty()
                ? "No known active subscription or recurring charge was detected inside the text you pasted. Check the spelling or add your service directly with + Add Subscription."
                : "Extracted " + parsed.size() + " subscription(s) strictly from the text you provided. Verify prices and click Add to My Subscriptions to save to Neon PostgreSQL.";

        return new ScanTextResponse(linkedVal, linkedType, extractor, note, parsed);
    }

    @Transactional
    public DiscoveryImportResponse importSelections(UUID userId, DiscoveryImportRequest req, String ipAddress) {
        String targetMode = req.targetMode() != null
                ? req.targetMode().trim().toUpperCase(Locale.ROOT)
                : "PERSONAL";

        List<DirectImportItem> normalizedItems = new ArrayList<>();
        if (req.items() != null && !req.items().isEmpty()) {
            normalizedItems.addAll(req.items());
        } else if (req.discoveryIds() != null && !req.discoveryIds().isEmpty()) {
            List<DiscoveredSubscription> stored = discoveredRepository.findAllById(req.discoveryIds()).stream()
                    .filter(d -> d.getOwnerUserId() == null || d.getOwnerUserId().equals(userId))
                    .toList();
            for (DiscoveredSubscription d : stored) {
                normalizedItems.add(new DirectImportItem(
                        d.getServiceName(),
                        d.getProviderName(),
                        d.getCategorySlug(),
                        d.getCapabilityGroup(),
                        d.getAmount(),
                        d.getCurrency(),
                        d.getBillingFrequency(),
                        null,
                        d.getNextBillingDate(),
                        d.getStatus(),
                        d.getPaymentMethodLabel(),
                        d.getSourceLabel(),
                        d.getSuggestedSeats(),
                        d.getNotes(),
                        "EMAIL".equals(d.getLookupType()) ? d.getLookupValue() : null,
                        "MOBILE".equals(d.getLookupType()) ? d.getLookupValue() : null
                ));
            }
        }

        if (normalizedItems.isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "NOTHING_TO_IMPORT",
                    "Select or extract at least one valid subscription to import.");
        }

        if ("BUSINESS_LICENSE".equals(targetMode)) {
            return importAsBusinessLicenses(userId, req.organizationId(), normalizedItems, ipAddress);
        }
        return importAsPersonalSubscriptions(userId, normalizedItems);
    }

    private void collectOrgDirectoryMatches(
            UUID userId,
            UUID requestedOrgId,
            String email,
            Set<String> personalKeys,
            Map<String, DiscoveredItemDto> out
    ) {
        List<UUID> orgIds;
        if (requestedOrgId != null) {
            authzService.requireMembership(requestedOrgId, userId);
            orgIds = List.of(requestedOrgId);
        } else {
            orgIds = memberRepository.findByUserId(userId).stream()
                    .map(OrganizationMember::getOrganizationId)
                    .distinct()
                    .toList();
        }

        for (UUID orgId : orgIds) {
            String orgName = organizationRepository.findById(orgId).map(Organization::getName).orElse("Organization");
            Map<UUID, BusinessLicense> licById = licenseRepository.findByOrganizationId(orgId).stream()
                    .collect(Collectors.toMap(BusinessLicense::getId, l -> l));

            List<OrganizationMember> matchingMembers = memberRepository.findByOrganizationId(orgId).stream()
                    .filter(m -> m.getEmail().equalsIgnoreCase(email))
                    .toList();

            if (!matchingMembers.isEmpty()) {
                Set<UUID> memberIds = matchingMembers.stream().map(OrganizationMember::getId).collect(Collectors.toSet());
                for (LicenseAssignment asg : assignmentRepository.findByOrganizationId(orgId)) {
                    if (!memberIds.contains(asg.getEmployeeId())) continue;
                    BusinessLicense lic = licById.get(asg.getLicenseId());
                    if (lic == null || "CANCELLED".equalsIgnoreCase(lic.getStatus())) continue;
                    SubscriptionStatus licStatus = "TRIAL".equalsIgnoreCase(lic.getStatus())
                            ? SubscriptionStatus.TRIAL : SubscriptionStatus.ACTIVE;
                    String k = normalizeKey(lic.getVendorName(), lic.getSoftwareName());
                    out.putIfAbsent(k, new DiscoveredItemDto(
                            lic.getId(),
                            lic.getSoftwareName(),
                            lic.getVendorName(),
                            "cat-productivity",
                            CapabilityGroup.PRODUCTIVITY_SUITE,
                            lic.getCostPerLicense(),
                            lic.getCurrency(),
                            lic.getBillingCycle(),
                            null,
                            normalizeFutureDate(lic.getRenewalDate(), lic.getBillingCycle()),
                            licStatus,
                            "Corporate Billing",
                            "Assigned Seat · " + orgName,
                            "BUSINESS",
                            lic.getTotalLicenses(),
                            "Active license assigned to " + email + " in " + orgName,
                            email,
                            personalKeys.contains(k),
                            true
                    ));
                }
            }

            for (Contract c : contractRepository.findByOrganizationIdOrderByRenewalDateAsc(orgId)) {
                if (!c.getContactEmail().equalsIgnoreCase(email)) continue;
                String k = normalizeKey(c.getVendorName(), c.getContractName());
                out.putIfAbsent(k, new DiscoveredItemDto(
                        c.getId(),
                        c.getContractName(),
                        c.getVendorName(),
                        "cat-productivity",
                        CapabilityGroup.PRODUCTIVITY_SUITE,
                        c.getContractValue(),
                        c.getCurrency(),
                        BillingFrequency.YEARLY,
                        null,
                        c.getRenewalDate(),
                        SubscriptionStatus.ACTIVE,
                        "Vendor Contract Invoice",
                        "Vendor Contract · " + orgName,
                        "BUSINESS",
                        1,
                        "Active vendor agreement with contact " + email,
                        email,
                        personalKeys.contains(k),
                        true
                ));
            }
        }
    }

    private List<DiscoveredItemDto> filterAiExtractedAgainstText(
            JsonNode root,
            String sourceText,
            String linkedVal,
            Set<String> personalNames
    ) {
        JsonNode items = root.path("items");
        if (!items.isArray()) return List.of();
        String lowerSource = sourceText.toLowerCase(Locale.ROOT);
        List<DiscoveredItemDto> results = new ArrayList<>();
        LocalDate today = LocalDate.now();

        for (JsonNode item : items) {
            String name = item.path("serviceName").asText("").trim();
            String provider = item.path("provider").asText("").trim();
            if (name.isEmpty()) continue;

            // Grounding guard: verify at least one meaningful word from serviceName or provider exists in the user's text
            if (!isMentionedInText(name, provider, lowerSource)) {
                continue;
            }

            CapabilityGroup group = parseCapability(item.path("capabilityGroup").asText("OTHER"));
            CurrencyCode cur = parseCurrency(item.path("currency").asText("INR"));
            BillingFrequency freq = parseFrequency(item.path("billingFrequency").asText("MONTHLY"));
            Integer customDays = item.path("customIntervalDays").isInt() ? item.get("customIntervalDays").asInt() : null;
            if (freq == BillingFrequency.CUSTOM && (customDays == null || customDays < 1)) {
                customDays = 84;
            }
            BigDecimal amount = item.path("amount").isNumber()
                    ? BigDecimal.valueOf(item.get("amount").asDouble()).setScale(2, java.math.RoundingMode.HALF_UP)
                    : new BigDecimal("199.00");
            if (amount.compareTo(new BigDecimal("0.01")) < 0) {
                amount = new BigDecimal("1.00");
            }
            SubscriptionStatus status = "TRIAL".equalsIgnoreCase(item.path("status").asText())
                    ? SubscriptionStatus.TRIAL : SubscriptionStatus.ACTIVE;

            results.add(new DiscoveredItemDto(
                    UUID.randomUUID(),
                    name,
                    provider.isEmpty() ? name : provider,
                    CATEGORY_BY_GROUP.getOrDefault(group, "cat-productivity"),
                    group,
                    amount,
                    cur,
                    freq,
                    customDays,
                    today.plusDays(freq == BillingFrequency.CUSTOM && customDays != null ? customDays : 30),
                    status,
                    item.path("paymentMethodLabel").asText("Scanned Receipt"),
                    "Scanned from Provided Receipt",
                    "PERSONAL",
                    1,
                    item.path("notes").asText("Extracted from pasted billing text"),
                    linkedVal,
                    personalNames.contains(name.toLowerCase(Locale.ROOT)),
                    false
            ));
        }
        return results;
    }

    private List<DiscoveredItemDto> parseTextDeterministically(
            String rawText,
            String linkedVal,
            Set<String> personalNames
    ) {
        String[] segments = rawText.split("[\\r\\n,;]+");
        Map<String, DiscoveredItemDto> found = new LinkedHashMap<>();
        LocalDate today = LocalDate.now();

        for (String seg : segments) {
            String cleanSeg = seg.trim();
            if (cleanSeg.isEmpty()) continue;
            String lower = cleanSeg.toLowerCase(Locale.ROOT);

            for (BrandRule rule : KNOWN_BRANDS) {
                boolean hit = rule.keywords().stream().anyMatch(lower::contains);
                if (!hit) continue;

                AmountAndCurrency parsedMoney = extractAmount(cleanSeg, rule.defaultAmount(), rule.currency());
                BillingFrequency freq = extractFrequency(lower, rule.frequency());
                Integer customDays = freq == BillingFrequency.CUSTOM ? extractDays(lower, 84) : null;
                boolean isRechargeBundle = lower.contains("recharge") || lower.contains("claimed") || lower.contains("jio");
                String displayName = rule.serviceName();
                if (rule.serviceName().startsWith("JioHotstar") && lower.contains("jio")) {
                    displayName = "JioHotstar (Jio Recharge Bundle)";
                }

                found.putIfAbsent(displayName.toLowerCase(Locale.ROOT), new DiscoveredItemDto(
                        UUID.randomUUID(),
                        displayName,
                        rule.provider(),
                        rule.categorySlug(),
                        rule.capabilityGroup(),
                        parsedMoney.amount(),
                        parsedMoney.currency(),
                        freq,
                        customDays,
                        today.plusDays(freq == BillingFrequency.CUSTOM && customDays != null ? customDays : 30),
                        lower.contains("trial") ? SubscriptionStatus.TRIAL : SubscriptionStatus.ACTIVE,
                        isRechargeBundle ? "Jio / Telecom Recharge" : "Scanned Receipt",
                        rule.sourceLabel(),
                        "PERSONAL",
                        1,
                        cleanSeg.length() > 180 ? cleanSeg.substring(0, 180) : cleanSeg,
                        linkedVal,
                        personalNames.contains(displayName.toLowerCase(Locale.ROOT)),
                        false
                ));
            }
        }
        return new ArrayList<>(found.values());
    }

    private DiscoveryImportResponse importAsPersonalSubscriptions(UUID userId, List<DirectImportItem> selected) {
        List<Subscription> existing = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        Set<String> existingKeys = existing.stream()
                .filter(s -> s.getStatus() != SubscriptionStatus.CANCELLED)
                .map(s -> normalizeKey(s.getProvider(), s.getName()))
                .collect(Collectors.toSet());
        Set<String> existingNames = existing.stream()
                .filter(s -> s.getStatus() != SubscriptionStatus.CANCELLED)
                .map(s -> s.getName().trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());

        List<SubscriptionResponse> created = new ArrayList<>();
        int skipped = 0;
        LocalDate today = LocalDate.now();

        for (DirectImportItem item : selected) {
            String key = normalizeKey(item.provider(), item.serviceName());
            String nameKey = item.serviceName().trim().toLowerCase(Locale.ROOT);
            if (!existingKeys.add(key) || !existingNames.add(nameKey)) {
                skipped++;
                continue;
            }
            BillingFrequency freq = item.billingFrequency() != null ? item.billingFrequency() : BillingFrequency.MONTHLY;
            Integer customDays = freq == BillingFrequency.CUSTOM
                    ? (item.customIntervalDays() != null && item.customIntervalDays() >= 1 ? item.customIntervalDays() : 84)
                    : null;
            LocalDate next = normalizeFutureDate(item.nextBillingDate(), freq);
            SubscriptionRequest subReq = new SubscriptionRequest(
                    item.serviceName().trim(),
                    item.provider().trim(),
                    item.categoryId(),
                    item.capabilityGroup(),
                    item.amount(),
                    item.currency(),
                    freq,
                    customDays,
                    today,
                    next,
                    item.paymentMethodLabel() != null && !item.paymentMethodLabel().isBlank()
                            ? item.paymentMethodLabel().trim() : "Verified Entry",
                    item.status() != null ? item.status() : SubscriptionStatus.ACTIVE,
                    true,
                    3,
                    item.notes(),
                    item.linkedEmail(),
                    item.linkedPhone()
            );
            created.add(subscriptionService.create(userId, subReq));
        }

        return new DiscoveryImportResponse(created.size(), skipped, null, null, created, List.of());
    }

    private DiscoveryImportResponse importAsBusinessLicenses(
            UUID userId,
            UUID requestedOrgId,
            List<DirectImportItem> selected,
            String ipAddress
    ) {
        Organization org = resolveOrProvisionOrganization(userId, requestedOrgId);
        List<Department> depts = departmentRepository.findByOrganizationId(org.getId());
        UUID deptId = depts.isEmpty() ? createDefaultDepartment(org.getId(), org.getDefaultCurrency()).getId() : depts.getFirst().getId();

        List<BusinessLicense> existing = licenseRepository.findByOrganizationId(org.getId());
        Set<String> existingKeys = existing.stream()
                .map(l -> normalizeKey(l.getVendorName(), l.getSoftwareName()))
                .collect(Collectors.toSet());

        List<BusinessLicense> created = new ArrayList<>();
        int skipped = 0;

        for (DirectImportItem item : selected) {
            String key = normalizeKey(item.provider(), item.serviceName());
            if (!existingKeys.add(key)) {
                skipped++;
                continue;
            }
            int seats = item.suggestedSeats() != null ? Math.max(1, item.suggestedSeats()) : 1;
            LocalDate next = normalizeFutureDate(item.nextBillingDate(), item.billingFrequency());
            BillingFrequency cycle = item.billingFrequency() == BillingFrequency.YEARLY
                    || item.billingFrequency() == BillingFrequency.QUARTERLY
                    ? item.billingFrequency()
                    : BillingFrequency.MONTHLY;

            BusinessLicense lic = licenseService.createPool(
                    org.getId(),
                    userId,
                    item.serviceName(),
                    item.provider(),
                    deptId,
                    "PER_SEAT",
                    seats,
                    item.amount(),
                    item.currency(),
                    cycle,
                    next,
                    ipAddress != null ? ipAddress : "127.0.0.1"
            );
            created.add(lic);
        }

        return new DiscoveryImportResponse(created.size(), skipped, org.getId(), org.getName(), List.of(), created);
    }

    private Organization resolveOrProvisionOrganization(UUID userId, UUID requestedOrgId) {
        if (requestedOrgId != null) {
            authzService.requireLicenseAdmin(requestedOrgId, userId);
            return organizationRepository.findById(requestedOrgId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "ORG_NOT_FOUND", "Organization not found."));
        }
        List<OrganizationMember> memberships = memberRepository.findByUserId(userId);
        if (!memberships.isEmpty()) {
            UUID orgId = memberships.getFirst().getOrganizationId();
            authzService.requireLicenseAdmin(orgId, userId);
            return organizationRepository.findById(orgId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "ORG_NOT_FOUND", "Organization not found."));
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        Instant now = Instant.now();
        Organization org = new Organization();
        org.setId(UUID.randomUUID());
        org.setName(user.getFullName() + " Workspace");
        org.setSlug("org-" + org.getId().toString().substring(0, 8));
        org.setOwnerId(userId);
        org.setCompanyEmail(user.getEmail());
        org.setIndustry("Technology & SaaS");
        org.setAnnualSaasBudget(new BigDecimal("1200000.00"));
        org.setCreatedAt(now);
        org.setUpdatedAt(now);
        organizationRepository.save(org);

        OrganizationMember owner = new OrganizationMember();
        owner.setId(UUID.randomUUID());
        owner.setOrganizationId(org.getId());
        owner.setUserId(userId);
        owner.setFullName(user.getFullName());
        owner.setEmail(user.getEmail());
        owner.setRole(OrgRole.OWNER);
        owner.setInviteStatus("ACTIVE");
        owner.setJoinedAt(LocalDate.now());
        owner.setAvatarInitials(user.getFullName().substring(0, Math.min(2, user.getFullName().length())).toUpperCase());
        memberRepository.save(owner);

        createDefaultDepartment(org.getId(), org.getDefaultCurrency());
        return org;
    }

    private Department createDefaultDepartment(UUID orgId, CurrencyCode currency) {
        Department dept = new Department();
        dept.setId(UUID.randomUUID());
        dept.setOrganizationId(orgId);
        dept.setName("Operations");
        dept.setMonthlyBudget(new BigDecimal("100000.00"));
        dept.setCurrency(currency != null ? currency : CurrencyCode.INR);
        dept.setCreatedAt(Instant.now());
        return departmentRepository.save(dept);
    }

    private record AmountAndCurrency(BigDecimal amount, CurrencyCode currency) {}

    private static AmountAndCurrency extractAmount(String text, String defaultVal, CurrencyCode defaultCur) {
        Matcher mUsd = AMOUNT_USD_PATTERN.matcher(text);
        if (mUsd.find()) {
            return new AmountAndCurrency(new BigDecimal(mUsd.group(1)), CurrencyCode.USD);
        }
        Matcher mInr = AMOUNT_INR_PATTERN.matcher(text);
        if (mInr.find()) {
            return new AmountAndCurrency(new BigDecimal(mInr.group(1)), CurrencyCode.INR);
        }
        Matcher mPlain = PLAIN_AMOUNT_PATTERN.matcher(text);
        while (mPlain.find()) {
            BigDecimal val = new BigDecimal(mPlain.group(1));
            if (val.compareTo(new BigDecimal("2000")) >= 0 && val.compareTo(new BigDecimal("2035")) <= 0) {
                continue; // Avoid picking a year like 2026 as price
            }
            if (val.compareTo(new BigDecimal("1000000")) > 0) {
                continue; // Avoid picking a 10-digit phone number as price
            }
            return new AmountAndCurrency(val, defaultCur);
        }
        return new AmountAndCurrency(new BigDecimal(defaultVal), defaultCur);
    }

    private static BillingFrequency extractFrequency(String lower, BillingFrequency fallback) {
        if (lower.contains("year") || lower.contains("annual")) return BillingFrequency.YEARLY;
        if (lower.contains("quarter")) return BillingFrequency.QUARTERLY;
        if (lower.contains("week")) return BillingFrequency.WEEKLY;
        if (lower.contains("day")) return BillingFrequency.CUSTOM;
        if (lower.contains("month") || lower.contains("/mo")) return BillingFrequency.MONTHLY;
        return fallback;
    }

    private static int extractDays(String lower, int fallback) {
        Matcher m = Pattern.compile("(\\d{1,3})\\s*days?").matcher(lower);
        if (m.find()) {
            int d = Integer.parseInt(m.group(1));
            if (d >= 1 && d <= 365) return d;
        }
        return fallback;
    }

    private static boolean isMentionedInText(String name, String provider, String lowerSource) {
        for (String token : (name + " " + provider).toLowerCase(Locale.ROOT).split("[^a-z0-9]+")) {
            if (token.length() >= 3 && !Set.of("the", "pro", "plus", "plan", "bundle", "via", "subscription", "team", "india").contains(token)) {
                if (lowerSource.contains(token)) return true;
            }
        }
        return false;
    }

    private static CapabilityGroup parseCapability(String raw) {
        try { return CapabilityGroup.valueOf(raw.trim().toUpperCase(Locale.ROOT)); }
        catch (Exception ignored) { return CapabilityGroup.OTHER; }
    }

    private static CurrencyCode parseCurrency(String raw) {
        try { return CurrencyCode.valueOf(raw.trim().toUpperCase(Locale.ROOT)); }
        catch (Exception ignored) { return CurrencyCode.INR; }
    }

    private static BillingFrequency parseFrequency(String raw) {
        try { return BillingFrequency.valueOf(raw.trim().toUpperCase(Locale.ROOT)); }
        catch (Exception ignored) { return BillingFrequency.MONTHLY; }
    }

    private static LocalDate normalizeFutureDate(LocalDate stored, BillingFrequency freq) {
        LocalDate today = LocalDate.now();
        if (stored == null) return today.plusDays(14);
        LocalDate candidate = stored;
        int guard = 0;
        while (!candidate.isAfter(today) && guard++ < 24) {
            candidate = BillingDateUtil.advanceBillingDate(candidate, freq, null, candidate.getDayOfMonth());
        }
        return candidate;
    }

    private static String normalizeKey(String provider, String name) {
        String p = provider == null ? "" : provider.trim().toLowerCase(Locale.ROOT);
        String n = name == null ? "" : name.trim().toLowerCase(Locale.ROOT);
        return p + "::" + n;
    }
}
