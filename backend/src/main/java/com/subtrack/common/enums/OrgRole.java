package com.subtrack.common.enums;

public enum OrgRole {
    OWNER,
    ADMIN,
    FINANCE,
    MANAGER,
    MEMBER;

    public boolean canManageLicenses() {
        return this == OWNER || this == ADMIN;
    }

    public boolean canApproveContracts() {
        return this == OWNER || this == ADMIN || this == FINANCE;
    }

    public boolean canViewAuditLogs() {
        return this == OWNER || this == ADMIN || this == FINANCE;
    }
}

