package com.internportal.view.admin;

import com.internportal.model.Role;
import com.internportal.view.common.DashboardFrame;
import com.internportal.view.common.PlaceholderPanel;

public class AdminDashboard extends DashboardFrame {

    public AdminDashboard() {
        super("Admin Dashboard", Role.ADMIN);

        addPage("Overview", new AdminOverviewPanel(() -> showPage("Applications")));
        addPage("Students", new StudentsPanel());
        addPage("Companies & Internships", new CompaniesInternshipsPanel());
        addPage("Applications", new ApplicationsPanel());
        addPage("Logbooks", new LogbookReviewPanel());
        addPage("Documents", new DocumentsPanel());

        showPage("Overview");
    }
}
