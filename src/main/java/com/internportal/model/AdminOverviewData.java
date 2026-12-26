package com.internportal.model;

import java.util.List;
import java.util.Map;

/** Snapshot of the portal figures shown on the admin overview. */
public record AdminOverviewData(
        int studentCount,
        int companyCount,
        int internshipCount,
        int openInternshipCount,
        int applicationCount,
        Map<ApplicationStatus, Integer> applicationCounts,
        List<ApplicationRecord> recentApplications) {

    public AdminOverviewData {
        applicationCounts = Map.copyOf(applicationCounts);
        recentApplications = List.copyOf(recentApplications);
    }
}
