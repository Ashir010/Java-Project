package com.internportal.service;

import com.internportal.dao.AdminOverviewDAO;
import com.internportal.dao.ApplicationReviewDAO;
import com.internportal.model.AdminOverviewData;

import java.sql.SQLException;

/** Loads the aggregate figures and latest applications for the admin dashboard. */
public class AdminOverviewService {

    private static final String DB_ERROR =
            "Cannot reach the database. Check that MySQL is running and db.properties is correct.";
    private static final int RECENT_APPLICATION_LIMIT = 6;

    private final AdminOverviewDAO overviewDAO = new AdminOverviewDAO();
    private final ApplicationReviewDAO applicationDAO = new ApplicationReviewDAO();

    public AdminOverviewData loadOverview() throws ServiceException {
        try {
            AdminOverviewDAO.Summary summary = overviewDAO.findSummary();
            return new AdminOverviewData(
                    summary.studentCount(),
                    summary.companyCount(),
                    summary.internshipCount(),
                    summary.openInternshipCount(),
                    summary.applicationCount(),
                    summary.applicationCounts(),
                    applicationDAO.findRecent(RECENT_APPLICATION_LIMIT));
        } catch (SQLException e) {
            String state = e.getSQLState();
            if (state != null && state.startsWith("08")) {
                throw new ServiceException(DB_ERROR, e);
            }
            throw new ServiceException("Database error: " + e.getMessage(), e);
        }
    }
}
