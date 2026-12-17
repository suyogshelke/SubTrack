package com.subtrack.auth.service;

import com.subtrack.audit.entity.AuditLog;
import com.subtrack.audit.repository.AuditLogRepository;
import com.subtrack.category.entity.Category;
import com.subtrack.category.repository.CategoryRepository;
import com.subtrack.common.enums.*;
import com.subtrack.contract.entity.Contract;
import com.subtrack.contract.repository.ContractRepository;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.entity.LicenseAssignment;
import com.subtrack.license.repository.BusinessLicenseRepository;
import com.subtrack.license.repository.LicenseAssignmentRepository;
import com.subtrack.notification.entity.Notification;
import com.subtrack.notification.repository.NotificationRepository;
import com.subtrack.organization.entity.Department;
import com.subtrack.organization.entity.Organization;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.repository.DepartmentRepository;
import com.subtrack.organization.repository.OrganizationMemberRepository;
import com.subtrack.organization.repository.OrganizationRepository;
import com.subtrack.payment.entity.Payment;
import com.subtrack.payment.repository.PaymentRepository;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.entity.SubscriptionPriceHistory;
import com.subtrack.subscription.repository.SubscriptionPriceHistoryRepository;
import com.subtrack.subscription.repository.SubscriptionRepository;
import com.subtrack.user.entity.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class DemoSeedService {
    private final CategoryRepository categoryRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final SubscriptionPriceHistoryRepository priceHistoryRepository;
    private final PaymentRepository paymentRepository;
    private final NotificationRepository notificationRepository;
    private final OrganizationRepository organizationRepository;
    private final DepartmentRepository departmentRepository;
    private final OrganizationMemberRepository memberRepository;
    private final BusinessLicenseRepository licenseRepository;
    private final LicenseAssignmentRepository assignmentRepository;
    private final ContractRepository contractRepository;
    private final AuditLogRepository auditLogRepository;

    public DemoSeedService(
            CategoryRepository categoryRepository,
            SubscriptionRepository subscriptionRepository,
            SubscriptionPriceHistoryRepository priceHistoryRepository,
            PaymentRepository paymentRepository,
            NotificationRepository notificationRepository,
            OrganizationRepository organizationRepository,
            DepartmentRepository departmentRepository,
            OrganizationMemberRepository memberRepository,
            BusinessLicenseRepository licenseRepository,
            LicenseAssignmentRepository assignmentRepository,
            ContractRepository contractRepository,
            AuditLogRepository auditLogRepository
    ) {
        this.categoryRepository = categoryRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.priceHistoryRepository = priceHistoryRepository;
        this.paymentRepository = paymentRepository;
        this.notificationRepository = notificationRepository;
        this.organizationRepository = organizationRepository;
        this.departmentRepository = departmentRepository;
        this.memberRepository = memberRepository;
        this.licenseRepository = licenseRepository;
        this.assignmentRepository = assignmentRepository;
        this.contractRepository = contractRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public Organization seedWorkspaceForUser(User user) {
        if (!subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(user.getId()).isEmpty()) {
            List<Organization> orgs = organizationRepository.findByOwnerId(user.getId());
            if (!orgs.isEmpty()) return orgs.getFirst();
        }

        Instant now = Instant.now();
        LocalDate today = LocalDate.now();
        UUID entCat = catId("cat-entertainment");
        UUID musicCat = catId("cat-music");
        UUID cloudCat = catId("cat-cloud");
        UUID designCat = catId("cat-design");
        UUID devCat = catId("cat-developer");
        UUID aiCat = catId("cat-ai");
        UUID fitCat = catId("cat-fitness");

        Subscription netflix = createSub(user.getId(), entCat, CapabilityGroup.VIDEO_STREAMING,
                "Netflix Premium 4K", "Netflix", "649.00", CurrencyCode.INR, BillingFrequency.MONTHLY,
                today.minusMonths(8), today.plusDays(2), "HDFC Millennia ••4219", SubscriptionStatus.ACTIVE, "#E50914", "NF", now);
        Subscription spotify = createSub(user.getId(), musicCat, CapabilityGroup.MUSIC_STREAMING,
                "Spotify Duo", "Spotify", "149.00", CurrencyCode.INR, BillingFrequency.MONTHLY,
                today.minusMonths(10), today.plusDays(6), "UPI Autopay • GPay", SubscriptionStatus.ACTIVE, "#1DB954", "SP", now);
        Subscription googleOne = createSub(user.getId(), cloudCat, CapabilityGroup.CLOUD_STORAGE,
                "Google One 2 TB", "Google", "650.00", CurrencyCode.INR, BillingFrequency.MONTHLY,
                today.minusMonths(14), today.plusDays(9), "ICICI Amazon Pay ••8812", SubscriptionStatus.ACTIVE, "#4285F4", "G1", now);
        Subscription dropbox = createSub(user.getId(), cloudCat, CapabilityGroup.CLOUD_STORAGE,
                "Dropbox Plus 2 TB", "Dropbox", "990.00", CurrencyCode.INR, BillingFrequency.MONTHLY,
                today.minusMonths(6), today.plusDays(12), "ICICI Amazon Pay ••8812", SubscriptionStatus.ACTIVE, "#0061FF", "DB", now);
        Subscription adobe = createSub(user.getId(), designCat, CapabilityGroup.DESIGN_SUITE,
                "Adobe Creative Cloud", "Adobe", "4990.00", CurrencyCode.INR, BillingFrequency.MONTHLY,
                today.minusMonths(12), today.plusDays(8), "HDFC Regalia ••1094", SubscriptionStatus.ACTIVE, "#FF0000", "CC", now);
        Subscription github = createSub(user.getId(), devCat, CapabilityGroup.AI_COPILOT,
                "GitHub Copilot Pro", "GitHub", "10.00", CurrencyCode.USD, BillingFrequency.MONTHLY,
                today.minusMonths(7), today.plusDays(5), "HDFC Regalia ••1094", SubscriptionStatus.ACTIVE, "#9B8CFF", "GH", now);
        Subscription cursor = createSub(user.getId(), aiCat, CapabilityGroup.AI_COPILOT,
                "Cursor Pro (Trial)", "Cursor", "20.00", CurrencyCode.USD, BillingFrequency.MONTHLY,
                today.minusDays(10), today.plusDays(4), "HDFC Regalia ••1094", SubscriptionStatus.TRIAL, "#55D6BE", "CR", now);
        Subscription cult = createSub(user.getId(), fitCat, CapabilityGroup.FITNESS_WELLNESS,
                "Cult.fit Pro Pass", "Cult.fit", "599.00", CurrencyCode.INR, BillingFrequency.MONTHLY,
                today.minusMonths(9), today.plusDays(3), "UPI Autopay • PhonePe", SubscriptionStatus.ACTIVE, "#FB7185", "CF", now);

        subscriptionRepository.saveAll(List.of(netflix, spotify, googleOne, dropbox, adobe, github, cursor, cult));

        SubscriptionPriceHistory cultHike = new SubscriptionPriceHistory();
        cultHike.setId(UUID.randomUUID());
        cultHike.setSubscriptionId(cult.getId());
        cultHike.setPreviousAmount(new BigDecimal("499.00"));
        cultHike.setNewAmount(new BigDecimal("599.00"));
        cultHike.setCurrency(CurrencyCode.INR);
        cultHike.setChangedAt(now.minusSeconds(86400L * 20));
        cultHike.setSource("VERIFIED_INVOICE");
        priceHistoryRepository.save(cultHike);

        // Historical payments for last 3 months
        for (int m = 0; m < 3; m++) {
            LocalDate pDate = today.minusMonths(m).withDayOfMonth(Math.min(10, today.lengthOfMonth()));
            paymentRepository.save(createPay(user.getId(), adobe, pDate, "ADBE-" + m, now));
            paymentRepository.save(createPay(user.getId(), netflix, pDate, "NFLX-" + m, now));
            paymentRepository.save(createPay(user.getId(), googleOne, pDate, "GOOG-" + m, now));
            paymentRepository.save(createPay(user.getId(), cult, pDate, "CULT-" + m, now));
        }

        Notification n1 = new Notification();
        n1.setId(UUID.randomUUID());
        n1.setUserId(user.getId());
        n1.setScope("PERSONAL");
        n1.setType("TRIAL_EXPIRING");
        n1.setTitle("Cursor Pro trial converts in 4 days");
        n1.setMessage("Your 14-day Cursor Pro trial ($20/mo) renews soon unless cancelled.");
        n1.setIdempotencyKey("demo-trial-" + user.getId());
        n1.setCreatedAt(now);
        notificationRepository.save(n1);

        // Business SaaS Demo Organization
        Organization org = new Organization();
        org.setId(UUID.randomUUID());
        org.setName("Acme Fintech Pvt Ltd");
        org.setSlug("acme-fintech-" + user.getId().toString().substring(0, 6));
        org.setOwnerId(user.getId());
        org.setCompanyEmail(user.getEmail());
        org.setIndustry("FinTech");
        org.setAnnualSaasBudget(new BigDecimal("4500000.00"));
        org.setCreatedAt(now);
        org.setUpdatedAt(now);
        organizationRepository.save(org);

        Department eng = createDept(org.getId(), "Engineering", "165000.00", now);
        Department design = createDept(org.getId(), "Product Design", "45000.00", now);
        Department ops = createDept(org.getId(), "Operations & IT", "95000.00", now);
        Department gtm = createDept(org.getId(), "Sales & GTM", "65000.00", now);
        departmentRepository.saveAll(List.of(eng, design, ops, gtm));

        OrganizationMember owner = createMember(org.getId(), user.getId(), user.getFullName(), user.getEmail(), ops.getId(), OrgRole.OWNER, today);
        OrganizationMember meera = createMember(org.getId(), null, "Meera Iyer", "meera@acmefintech.in", ops.getId(), OrgRole.ADMIN, today.minusMonths(9));
        OrganizationMember kabir = createMember(org.getId(), null, "Kabir Sharma", "kabir@acmefintech.in", eng.getId(), OrgRole.MANAGER, today.minusMonths(8));
        OrganizationMember ananya = createMember(org.getId(), null, "Ananya Verma", "ananya@acmefintech.in", design.getId(), OrgRole.MANAGER, today.minusMonths(7));
        OrganizationMember neha = createMember(org.getId(), null, "Neha Kulkarni", "neha@acmefintech.in", gtm.getId(), OrgRole.FINANCE, today.minusMonths(6));
        memberRepository.saveAll(List.of(owner, meera, kabir, ananya, neha));

        BusinessLicense m365 = createLic(org.getId(), ops.getId(), "Microsoft 365 Business", "Microsoft", 50, 42, "1650.00", today.plusDays(30), "#00A4EF", now);
        BusinessLicense slack = createLic(org.getId(), ops.getId(), "Slack Business+", "Salesforce / Slack", 40, 35, "1120.00", today.plusDays(18), "#E01E5A", now);
        BusinessLicense figma = createLic(org.getId(), design.getId(), "Figma Organization", "Figma", 20, 14, "3200.00", today.plusDays(37), "#A259FF", now);
        BusinessLicense ghEnt = createLic(org.getId(), eng.getId(), "GitHub Enterprise", "GitHub", 30, 28, "1850.00", today.plusDays(46), "#9B8CFF", now);
        licenseRepository.saveAll(List.of(m365, slack, figma, ghEnt));

        LicenseAssignment a1 = new LicenseAssignment();
        a1.setId(UUID.randomUUID());
        a1.setOrganizationId(org.getId());
        a1.setLicenseId(figma.getId());
        a1.setEmployeeId(ananya.getId());
        a1.setAssignedAt(now.minusSeconds(86400L * 90));
        a1.setLastActivityAt(now.minusSeconds(86400L * 45));
        a1.setActivitySource("SSO_SCIM");
        a1.setStatus("DORMANT");
        assignmentRepository.save(a1);

        Contract cSlack = new Contract();
        cSlack.setId(UUID.randomUUID());
        cSlack.setOrganizationId(org.getId());
        cSlack.setVendorName("Salesforce / Slack");
        cSlack.setContactEmail("enterprise@slack.com");
        cSlack.setWebsite("https://slack.com");
        cSlack.setContractName("Slack Business+ Annual Workspace MSA");
        cSlack.setContractValue(new BigDecimal("537600.00"));
        cSlack.setPreviousContractValue(new BigDecimal("480000.00"));
        cSlack.setCurrency(CurrencyCode.INR);
        cSlack.setStartDate(today.minusMonths(11));
        cSlack.setEndDate(today.plusDays(18));
        cSlack.setRenewalDate(today.plusDays(18));
        cSlack.setAutoRenew(true);
        cSlack.setRenewalOwnerId(meera.getId());
        cSlack.setApprovalStatus(ContractApprovalStatus.PENDING_REVIEW);
        cSlack.setCreatedAt(now);
        cSlack.setUpdatedAt(now);
        contractRepository.save(cSlack);

        AuditLog log = new AuditLog();
        log.setId(UUID.randomUUID());
        log.setOrganizationId(org.getId());
        log.setUserId(user.getId());
        log.setActorName(user.getFullName());
        log.setActorRole(OrgRole.OWNER);
        log.setAction("WORKSPACE_INITIALIZED");
        log.setResourceType("ORGANIZATION");
        log.setResourceId(org.getId().toString());
        log.setSummary("Initialized Acme Fintech SaaS governance workspace with PostgreSQL persistence.");
        log.setIpAddress("127.0.0.1");
        log.setCreatedAt(now);
        auditLogRepository.save(log);

        return org;
    }

    private UUID catId(String slug) {
        return categoryRepository.findBySlug(slug).map(Category::getId)
                .orElseGet(() -> categoryRepository.findAll().getFirst().getId());
    }

    private Subscription createSub(
            UUID userId, UUID catId, CapabilityGroup cap, String name, String provider,
            String amount, CurrencyCode currency, BillingFrequency freq,
            LocalDate start, LocalDate next, String method, SubscriptionStatus status,
            String color, String badge, Instant now
    ) {
        Subscription s = new Subscription();
        s.setId(UUID.randomUUID());
        s.setUserId(userId);
        s.setCategoryId(catId);
        s.setCapabilityGroup(cap);
        s.setName(name);
        s.setProvider(provider);
        s.setAmount(new BigDecimal(amount));
        s.setCurrency(currency);
        s.setBillingFrequency(freq);
        s.setStartDate(start);
        s.setNextBillingDate(next);
        s.setPaymentMethodLabel(method);
        s.setStatus(status);
        s.setReminderEnabled(true);
        s.setReminderDaysBefore(3);
        s.setLogoColor(color);
        s.setLogoBadge(badge);
        s.setCreatedAt(now);
        s.setUpdatedAt(now);
        return s;
    }

    private Payment createPay(UUID userId, Subscription sub, LocalDate date, String ref, Instant now) {
        Payment p = new Payment();
        p.setId(UUID.randomUUID());
        p.setUserId(userId);
        p.setSubscriptionId(sub.getId());
        p.setSubscriptionName(sub.getName());
        p.setAmount(sub.getAmount());
        p.setCurrency(sub.getCurrency());
        p.setPaymentDate(date);
        p.setStatus("PAID");
        p.setReference(ref);
        p.setCreatedAt(now);
        return p;
    }

    private Department createDept(UUID orgId, String name, String budget, Instant now) {
        Department d = new Department();
        d.setId(UUID.randomUUID());
        d.setOrganizationId(orgId);
        d.setName(name);
        d.setMonthlyBudget(new BigDecimal(budget));
        d.setCurrency(CurrencyCode.INR);
        d.setCreatedAt(now);
        return d;
    }

    private OrganizationMember createMember(
            UUID orgId, UUID userId, String fullName, String email, UUID deptId, OrgRole role, LocalDate joined
    ) {
        OrganizationMember m = new OrganizationMember();
        m.setId(UUID.randomUUID());
        m.setOrganizationId(orgId);
        m.setUserId(userId);
        m.setFullName(fullName);
        m.setEmail(email);
        m.setDepartmentId(deptId);
        m.setRole(role);
        m.setInviteStatus("ACTIVE");
        m.setJoinedAt(joined);
        String[] parts = fullName.split("\\s+");
        m.setAvatarInitials(parts.length >= 2
                ? ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase()
                : fullName.substring(0, Math.min(2, fullName.length())).toUpperCase());
        return m;
    }

    private BusinessLicense createLic(
            UUID orgId, UUID deptId, String name, String vendor, int total, int used,
            String cost, LocalDate renewal, String color, Instant now
    ) {
        BusinessLicense l = new BusinessLicense();
        l.setId(UUID.randomUUID());
        l.setOrganizationId(orgId);
        l.setDepartmentId(deptId);
        l.setSoftwareName(name);
        l.setVendorName(vendor);
        l.setTotalLicenses(total);
        l.setUsedLicenses(used);
        l.setCostPerLicense(new BigDecimal(cost));
        l.setCurrency(CurrencyCode.INR);
        l.setBillingCycle(BillingFrequency.MONTHLY);
        l.setRenewalDate(renewal);
        l.setStatus("ACTIVE");
        l.setLogoColor(color);
        l.setCreatedAt(now);
        l.setUpdatedAt(now);
        return l;
    }
}

