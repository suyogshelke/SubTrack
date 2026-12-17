package com.subtrack.discovery.service;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.OrgRole;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.util.BillingDateUtil;
import com.subtrack.discovery.dto.DiscoveryDtos.*;
import com.subtrack.discovery.entity.DiscoveredSubscription;
import com.subtrack.discovery.repository.DiscoveredSubscriptionRepository;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.repository.BusinessLicenseRepository;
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
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class DiscoveryService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Set<String> CONSUMER_DOMAINS = Set.of(
            "gmail.com", "googlemail.com", "yahoo.com", "yahoo.in", "outlook.com",
            "hotmail.com", "live.com", "icloud.com", "me.com", "proton.me", "protonmail.com"
    );

    private record TemplateDef(
            String serviceName,
            String provider,
            String categorySlug,
            CapabilityGroup capabilityGroup,
            String amount,
            CurrencyCode currency,
            BillingFrequency frequency,
            int offsetDays,
            SubscriptionStatus status,
            String paymentLabel,
            String sourceLabel,
            String targetScope,
            int suggestedSeats,
            String notes
    ) {}

    private static final List<TemplateDef> MOBILE_TEMPLATES = List.of(
            new TemplateDef("JioFiber Home + OTT", "Reliance Jio", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "999.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 6, SubscriptionStatus.ACTIVE, "Jio AutoPay UPI", "Telecom & UPI Mandate", "PERSONAL", 1, "Active broadband & OTT bundle linked to mobile number"),
            new TemplateDef("Disney+ Hotstar Super", "Hotstar", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "899.00", CurrencyCode.INR, BillingFrequency.YEARLY, 18, SubscriptionStatus.ACTIVE, "PhonePe AutoPay", "UPI AutoPay Registry", "PERSONAL", 1, "Annual mobile-linked OTT plan"),
            new TemplateDef("Spotify Premium Individual", "Spotify", "cat-music", CapabilityGroup.MUSIC_STREAMING, "119.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 9, SubscriptionStatus.ACTIVE, "GPay AutoPay", "UPI AutoPay Registry", "PERSONAL", 1, "Active audio streaming mandate"),
            new TemplateDef("Google One 2 TB", "Google", "cat-cloud", CapabilityGroup.CLOUD_STORAGE, "650.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 13, SubscriptionStatus.ACTIVE, "Play Store UPI", "Carrier & Play Billing", "PERSONAL", 1, "Backup storage linked to primary mobile"),
            new TemplateDef("YouTube Premium", "Google", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "149.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 11, SubscriptionStatus.ACTIVE, "GPay AutoPay", "UPI AutoPay Registry", "PERSONAL", 1, "Ad-free YouTube + YT Music mandate"),
            new TemplateDef("Zomato Gold Membership", "Zomato", "cat-fitness", CapabilityGroup.FITNESS_WELLNESS, "299.00", CurrencyCode.INR, BillingFrequency.QUARTERLY, 21, SubscriptionStatus.ACTIVE, "Paytm UPI AutoPay", "Mobile Mandate Registry", "PERSONAL", 1, "Quarterly mobile number loyalty subscription"),
            new TemplateDef("Cult.fit Live & Gym Pass", "Cure.fit", "cat-fitness", CapabilityGroup.FITNESS_WELLNESS, "1499.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 15, SubscriptionStatus.TRIAL, "PhonePe AutoPay", "App Mandate Match", "PERSONAL", 1, "Fitness membership active on mobile login")
    );

    private static final List<TemplateDef> PERSONAL_EMAIL_TEMPLATES = List.of(
            new TemplateDef("Netflix Premium 4K", "Netflix", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "649.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 5, SubscriptionStatus.ACTIVE, "HDFC Visa ••4219", "Email Receipt Match", "PERSONAL", 1, "Recurring streaming billing receipt detected"),
            new TemplateDef("Spotify Premium", "Spotify", "cat-music", CapabilityGroup.MUSIC_STREAMING, "119.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 8, SubscriptionStatus.ACTIVE, "GPay AutoPay", "Email Receipt Match", "PERSONAL", 1, "Music plan linked to email address"),
            new TemplateDef("ChatGPT Plus", "OpenAI", "cat-ai", CapabilityGroup.AI_COPILOT, "20.00", CurrencyCode.USD, BillingFrequency.MONTHLY, 10, SubscriptionStatus.ACTIVE, "ICICI Visa ••8812", "Email Invoice Match", "PERSONAL", 1, "Active AI Copilot subscription tied to email"),
            new TemplateDef("Google One 2 TB", "Google", "cat-cloud", CapabilityGroup.CLOUD_STORAGE, "650.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 14, SubscriptionStatus.ACTIVE, "Google Pay UPI", "Account Billing Registry", "PERSONAL", 1, "Cloud backup linked to Google account email"),
            new TemplateDef("Amazon Prime Annual", "Amazon", "cat-entertainment", CapabilityGroup.VIDEO_STREAMING, "1499.00", CurrencyCode.INR, BillingFrequency.YEARLY, 25, SubscriptionStatus.ACTIVE, "Amazon Pay ICICI", "Email Order Receipt", "PERSONAL", 1, "Annual Prime membership active on email"),
            new TemplateDef("Apple iCloud+ 200 GB", "Apple", "cat-cloud", CapabilityGroup.CLOUD_STORAGE, "219.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 16, SubscriptionStatus.ACTIVE, "Apple Pay UPI", "Email Receipt Match", "PERSONAL", 1, "Cloud storage tied to Apple ID email"),
            new TemplateDef("Canva Pro", "Canva", "cat-design", CapabilityGroup.DESIGN_SUITE, "499.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 19, SubscriptionStatus.TRIAL, "HDFC Visa ••4219", "Trial Activation Notice", "PERSONAL", 1, "Design suite trial detected on email")
    );

    private static final List<TemplateDef> BUSINESS_EMAIL_TEMPLATES = List.of(
            new TemplateDef("Microsoft 365 Business Standard", "Microsoft", "cat-productivity", CapabilityGroup.PRODUCTIVITY_SUITE, "660.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 12, SubscriptionStatus.ACTIVE, "Corporate Visa ••9104", "Corporate SSO Directory", "BUSINESS", 20, "Organization suite licenses tied to domain"),
            new TemplateDef("Slack Business+", "Slack", "cat-productivity", CapabilityGroup.TEAM_CHAT, "12.50", CurrencyCode.USD, BillingFrequency.MONTHLY, 17, SubscriptionStatus.ACTIVE, "Corporate Visa ••9104", "Corporate SSO Directory", "BUSINESS", 25, "Workspace messaging seats active for team"),
            new TemplateDef("Figma Professional", "Figma", "cat-design", CapabilityGroup.DESIGN_SUITE, "15.00", CurrencyCode.USD, BillingFrequency.MONTHLY, 20, SubscriptionStatus.ACTIVE, "Corporate Visa ••9104", "Vendor Billing Sync", "BUSINESS", 10, "Product design team seats"),
            new TemplateDef("GitHub Team", "GitHub", "cat-developer", CapabilityGroup.DEV_PLATFORM, "4.00", CurrencyCode.USD, BillingFrequency.MONTHLY, 24, SubscriptionStatus.ACTIVE, "Corporate Visa ••9104", "Developer Org Directory", "BUSINESS", 18, "Engineering repositories and CI seats"),
            new TemplateDef("ChatGPT Team", "OpenAI", "cat-ai", CapabilityGroup.AI_COPILOT, "25.00", CurrencyCode.USD, BillingFrequency.MONTHLY, 11, SubscriptionStatus.ACTIVE, "Corporate Visa ••9104", "Work Email Invoice Match", "BUSINESS", 12, "Organization AI assistant seats"),
            new TemplateDef("Zoom Workplace Pro", "Zoom", "cat-productivity", CapabilityGroup.PRODUCTIVITY_SUITE, "1300.00", CurrencyCode.INR, BillingFrequency.MONTHLY, 28, SubscriptionStatus.ACTIVE, "Corporate Visa ••9104", "Vendor Billing Sync", "BUSINESS", 15, "Video conferencing licenses")
    );

    private final DiscoveredSubscriptionRepository discoveredRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final SubscriptionService subscriptionService;
    private final BusinessLicenseRepository licenseRepository;
    private final LicenseService licenseService;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final DepartmentRepository departmentRepository;
    private final OrganizationAuthorizationService authzService;
    private final UserRepository userRepository;

    public DiscoveryService(
            DiscoveredSubscriptionRepository discoveredRepository,
            SubscriptionRepository subscriptionRepository,
            SubscriptionService subscriptionService,
            BusinessLicenseRepository licenseRepository,
            LicenseService licenseService,
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository memberRepository,
            DepartmentRepository departmentRepository,
            OrganizationAuthorizationService authzService,
            UserRepository userRepository
    ) {
        this.discoveredRepository = discoveredRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.subscriptionService = subscriptionService;
        this.licenseRepository = licenseRepository;
        this.licenseService = licenseService;
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.departmentRepository = departmentRepository;
        this.authzService = authzService;
        this.userRepository = userRepository;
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

        String cleaned = trimmed.replaceAll("[\\s\\-().]", "");
        if (cleaned.startsWith("+")) {
            cleaned = cleaned.substring(1);
        }
        if (!cleaned.matches("\\d{7,15}")) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_MOBILE",
                    "Enter a valid mobile number (7 to 15 digits) or email ID.");
        }
        String canonical;
        if (cleaned.length() == 10 && cleaned.matches("[6-9]\\d{9}")) {
            canonical = "+91" + cleaned;
        } else {
            canonical = "+" + cleaned;
        }
        return new NormalizedIdentifier("MOBILE", canonical);
    }

    @Transactional
    public DiscoverySearchResponse search(UUID userId, DiscoverySearchRequest req) {
        NormalizedIdentifier id = parseIdentifier(req.query());
        String scope = req.scope() != null ? req.scope().trim().toUpperCase(Locale.ROOT) : "PERSONAL";

        List<DiscoveredSubscription> stored = discoveredRepository
                .findByLookupTypeAndLookupValueOrderByServiceNameAsc(id.lookupType(), id.lookupValue());

        if (stored.isEmpty()) {
            stored = seedAndPersistDiscoverySet(id, scope);
        }

        List<Subscription> existingPersonal = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        Set<String> trackedPersonalKeys = existingPersonal.stream()
                .filter(s -> s.getStatus() != SubscriptionStatus.CANCELLED)
                .map(s -> normalizeKey(s.getProvider(), s.getName()))
                .collect(Collectors.toSet());
        Set<String> trackedPersonalNames = existingPersonal.stream()
                .filter(s -> s.getStatus() != SubscriptionStatus.CANCELLED)
                .map(s -> s.getName().trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());

        Set<String> trackedBusinessKeys = new HashSet<>();
        UUID resolvedOrgId = resolveOptionalOrgId(userId, req.organizationId());
        if (resolvedOrgId != null) {
            licenseRepository.findByOrganizationId(resolvedOrgId).forEach(l -> {
                trackedBusinessKeys.add(normalizeKey(l.getVendorName(), l.getSoftwareName()));
                trackedBusinessKeys.add(l.getSoftwareName().trim().toLowerCase(Locale.ROOT));
            });
        }

        List<DiscoveredItemDto> items = stored.stream()
                .map(d -> {
                    boolean addedPersonal = trackedPersonalKeys.contains(normalizeKey(d.getProviderName(), d.getServiceName()))
                            || trackedPersonalNames.contains(d.getServiceName().trim().toLowerCase(Locale.ROOT));
                    boolean addedBusiness = trackedBusinessKeys.contains(normalizeKey(d.getProviderName(), d.getServiceName()))
                            || trackedBusinessKeys.contains(d.getServiceName().trim().toLowerCase(Locale.ROOT));
                    return new DiscoveredItemDto(
                            d.getId(),
                            d.getServiceName(),
                            d.getProviderName(),
                            d.getCategorySlug(),
                            d.getCapabilityGroup(),
                            d.getAmount(),
                            d.getCurrency(),
                            d.getBillingFrequency(),
                            normalizeFutureDate(d.getNextBillingDate(), d.getBillingFrequency()),
                            d.getStatus(),
                            d.getPaymentMethodLabel(),
                            d.getSourceLabel(),
                            d.getTargetScope(),
                            d.getSuggestedSeats(),
                            d.getNotes(),
                            addedPersonal,
                            addedBusiness
                    );
                })
                .toList();

        int alreadyCount = (int) items.stream().filter(DiscoveredItemDto::alreadyTrackedPersonal).count();
        String note = "Matched " + items.size() + " active recurring service(s) for " + id.lookupValue()
                + " in the SubTrack Discovery Directory. Select any subscription to add it to My Subscriptions.";

        return new DiscoverySearchResponse(
                id.lookupValue(),
                id.lookupType(),
                items.size(),
                alreadyCount,
                note,
                items
        );
    }

    @Transactional
    public DiscoveryImportResponse importSelections(UUID userId, DiscoveryImportRequest req, String ipAddress) {
        List<DiscoveredSubscription> selected = discoveredRepository.findAllById(req.discoveryIds());
        if (selected.isEmpty()) {
            throw new AppException(HttpStatus.NOT_FOUND, "DISCOVERY_NOT_FOUND",
                    "No matching discovery records found for the requested selection.");
        }

        String targetMode = req.targetMode() != null
                ? req.targetMode().trim().toUpperCase(Locale.ROOT)
                : "PERSONAL";

        if ("BUSINESS_LICENSE".equals(targetMode)) {
            return importAsBusinessLicenses(userId, req.organizationId(), selected, ipAddress);
        }
        return importAsPersonalSubscriptions(userId, selected);
    }

    private DiscoveryImportResponse importAsPersonalSubscriptions(UUID userId, List<DiscoveredSubscription> selected) {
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

        for (DiscoveredSubscription d : selected) {
            String key = normalizeKey(d.getProviderName(), d.getServiceName());
            String nameKey = d.getServiceName().trim().toLowerCase(Locale.ROOT);
            if (!existingKeys.add(key) || !existingNames.add(nameKey)) {
                skipped++;
                continue;
            }
            LocalDate next = normalizeFutureDate(d.getNextBillingDate(), d.getBillingFrequency());
            LocalDate start = today.minusDays(14);
            SubscriptionRequest subReq = new SubscriptionRequest(
                    d.getServiceName(),
                    d.getProviderName(),
                    d.getCategorySlug(),
                    d.getCapabilityGroup(),
                    d.getAmount(),
                    d.getCurrency(),
                    d.getBillingFrequency(),
                    null,
                    start,
                    next,
                    d.getPaymentMethodLabel(),
                    d.getStatus(),
                    true,
                    3,
                    "Linked via " + d.getSourceLabel() + " (" + d.getLookupValue() + ")"
            );
            created.add(subscriptionService.create(userId, subReq));
        }

        return new DiscoveryImportResponse(created.size(), skipped, null, null, created, List.of());
    }

    private DiscoveryImportResponse importAsBusinessLicenses(
            UUID userId,
            UUID requestedOrgId,
            List<DiscoveredSubscription> selected,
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

        for (DiscoveredSubscription d : selected) {
            String key = normalizeKey(d.getProviderName(), d.getServiceName());
            if (!existingKeys.add(key)) {
                skipped++;
                continue;
            }
            int seats = Math.max(1, d.getSuggestedSeats());
            LocalDate next = normalizeFutureDate(d.getNextBillingDate(), d.getBillingFrequency());
            BillingFrequency cycle = d.getBillingFrequency() == BillingFrequency.YEARLY
                    || d.getBillingFrequency() == BillingFrequency.QUARTERLY
                    ? d.getBillingFrequency()
                    : BillingFrequency.MONTHLY;

            BusinessLicense lic = licenseService.createPool(
                    org.getId(),
                    userId,
                    d.getServiceName(),
                    d.getProviderName(),
                    deptId,
                    "PER_SEAT",
                    seats,
                    d.getAmount(),
                    d.getCurrency(),
                    cycle,
                    next,
                    ipAddress != null ? ipAddress : "127.0.0.1"
            );
            created.add(lic);
        }

        return new DiscoveryImportResponse(created.size(), skipped, org.getId(), org.getName(), List.of(), created);
    }

    private UUID resolveOptionalOrgId(UUID userId, UUID requestedOrgId) {
        if (requestedOrgId != null) {
            authzService.requireMembership(requestedOrgId, userId);
            return requestedOrgId;
        }
        List<OrganizationMember> memberships = memberRepository.findByUserId(userId);
        return memberships.isEmpty() ? null : memberships.getFirst().getOrganizationId();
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

    private List<DiscoveredSubscription> seedAndPersistDiscoverySet(NormalizedIdentifier id, String scope) {
        List<TemplateDef> pool = selectTemplates(id, scope);
        int hash = Math.abs(id.lookupValue().hashCode());
        int count = Math.min(pool.size(), 4 + (hash % 2));
        int startIndex = hash % pool.size();

        Instant now = Instant.now();
        LocalDate today = LocalDate.now();
        List<DiscoveredSubscription> created = new ArrayList<>();

        for (int i = 0; i < count; i++) {
            TemplateDef tpl = pool.get((startIndex + i) % pool.size());
            DiscoveredSubscription rec = new DiscoveredSubscription();
            rec.setId(UUID.randomUUID());
            rec.setLookupType(id.lookupType());
            rec.setLookupValue(id.lookupValue());
            rec.setServiceName(tpl.serviceName());
            rec.setProviderName(tpl.provider());
            rec.setCategorySlug(tpl.categorySlug());
            rec.setCapabilityGroup(tpl.capabilityGroup());
            rec.setAmount(new BigDecimal(tpl.amount()));
            rec.setCurrency(tpl.currency());
            rec.setBillingFrequency(tpl.frequency());
            rec.setNextBillingDate(today.plusDays(tpl.offsetDays()));
            rec.setStatus(tpl.status());
            rec.setPaymentMethodLabel(tpl.paymentLabel());
            rec.setSourceLabel(tpl.sourceLabel());
            rec.setTargetScope(tpl.targetScope());
            rec.setSuggestedSeats(tpl.suggestedSeats());
            rec.setNotes(tpl.notes());
            rec.setCreatedAt(now);
            created.add(rec);
        }

        created.sort(Comparator.comparing(DiscoveredSubscription::getServiceName));
        return discoveredRepository.saveAll(created);
    }

    private static List<TemplateDef> selectTemplates(NormalizedIdentifier id, String scope) {
        if ("MOBILE".equals(id.lookupType())) {
            return MOBILE_TEMPLATES;
        }
        String domain = id.lookupValue().substring(id.lookupValue().indexOf('@') + 1);
        if ("BUSINESS".equals(scope) || !CONSUMER_DOMAINS.contains(domain)) {
            if (!CONSUMER_DOMAINS.contains(domain)) {
                return BUSINESS_EMAIL_TEMPLATES;
            }
            List<TemplateDef> combined = new ArrayList<>();
            combined.addAll(BUSINESS_EMAIL_TEMPLATES.subList(0, 3));
            combined.addAll(PERSONAL_EMAIL_TEMPLATES.subList(0, 3));
            return combined;
        }
        return PERSONAL_EMAIL_TEMPLATES;
    }

    private static LocalDate normalizeFutureDate(LocalDate stored, BillingFrequency freq) {
        LocalDate today = LocalDate.now();
        if (stored == null) return today.plusDays(7);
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
