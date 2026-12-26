package com.internportal.dao;

import com.internportal.model.ApplicationStatus;
import com.internportal.util.DBConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.EnumMap;
import java.util.Map;

/** Aggregated counts for the admin overview and reports. */
public class AdminOverviewDAO {

    public Summary findSummary() throws SQLException {
        String totalsSql =
                "SELECT (SELECT COUNT(*) FROM students) AS students, "
              + "(SELECT COUNT(*) FROM companies) AS companies, "
              + "(SELECT COUNT(*) FROM internships) AS internships, "
              + "(SELECT COUNT(*) FROM internships "
              + " WHERE status = 'OPEN' AND deadline >= CURDATE()) AS open_internships, "
              + "(SELECT COUNT(*) FROM applications) AS applications";
        String statusesSql =
                "SELECT status, COUNT(*) AS application_count "
              + "FROM applications GROUP BY status";

        try (Connection con = DBConnection.getConnection()) {
            int students;
            int companies;
            int internships;
            int openInternships;
            int applications;
            try (PreparedStatement ps = con.prepareStatement(totalsSql);
                 ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    throw new SQLException("The admin overview totals query returned no result.");
                }
                students = rs.getInt("students");
                companies = rs.getInt("companies");
                internships = rs.getInt("internships");
                openInternships = rs.getInt("open_internships");
                applications = rs.getInt("applications");
            }

            Map<ApplicationStatus, Integer> statusCounts = new EnumMap<>(ApplicationStatus.class);
            for (ApplicationStatus status : ApplicationStatus.values()) {
                statusCounts.put(status, 0);
            }
            try (PreparedStatement ps = con.prepareStatement(statusesSql);
                 ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    statusCounts.put(
                            ApplicationStatus.valueOf(rs.getString("status")),
                            rs.getInt("application_count"));
                }
            }

            return new Summary(students, companies, internships, openInternships,
                    applications, statusCounts);
        }
    }

    public record Summary(
            int studentCount,
            int companyCount,
            int internshipCount,
            int openInternshipCount,
            int applicationCount,
            Map<ApplicationStatus, Integer> applicationCounts) {

        public Summary {
            applicationCounts = Map.copyOf(applicationCounts);
        }
    }
}
