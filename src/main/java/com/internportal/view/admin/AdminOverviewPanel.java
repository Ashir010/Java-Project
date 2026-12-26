package com.internportal.view.admin;

import com.internportal.model.AdminOverviewData;
import com.internportal.model.ApplicationRecord;
import com.internportal.model.ApplicationStatus;
import com.internportal.service.AdminOverviewService;
import com.internportal.service.ApplicationReviewService;
import com.internportal.service.ServiceException;
import com.internportal.view.common.PaddedCellRenderer;
import com.internportal.view.common.StatusCellRenderer;

import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JFileChooser;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JProgressBar;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.SwingConstants;
import javax.swing.SwingWorker;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Cursor;
import java.awt.Dimension;
import java.awt.FlowLayout;
import java.awt.Font;
import java.awt.GridLayout;
import java.awt.event.HierarchyEvent;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.ExecutionException;

/** Admin overview with live portal totals, application status, and CSV reports. */
public class AdminOverviewPanel extends JPanel {

    private static final Color BLUE = new Color(0x1E5AA8);
    private static final Color INK = new Color(0x25364A);
    private static final Color MUTED = new Color(0x68798D);
    private static final Color LINE = new Color(0xE2E8EF);
    private static final Color SURFACE = Color.WHITE;
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy");

    private final AdminOverviewService overviewService = new AdminOverviewService();
    private final ApplicationReviewService applicationService = new ApplicationReviewService();
    private final JLabel errorLabel = new JLabel(" ");
    private final JLabel[] metricValues = new JLabel[4];
    private final JLabel[] statusValues = new JLabel[ApplicationStatus.values().length];
    private final JProgressBar[] statusBars = new JProgressBar[ApplicationStatus.values().length];
    private final JButton refreshButton = new JButton("Refresh");
    private final JButton exportButton = new JButton("Export applications CSV");
    private final JLabel reportCount = new JLabel("Export the full application register for reporting.");
    private final JLabel[] metricDetails = new JLabel[4];
    private final DefaultTableModel tableModel = new DefaultTableModel(
            new String[]{"Student", "Internship", "Company", "Applied on", "Status"}, 0) {
        @Override
        public boolean isCellEditable(int row, int column) {
            return false;
        }
    };
    private boolean loading;

    public AdminOverviewPanel(Runnable openApplications) {
        super(new BorderLayout());
        setBackground(new Color(0xF2F5F9));

        JPanel page = new JPanel();
        page.setOpaque(false);
        page.setBorder(BorderFactory.createEmptyBorder(24, 28, 28, 28));
        page.setLayout(new javax.swing.BoxLayout(page, javax.swing.BoxLayout.Y_AXIS));
        page.add(buildHeading());
        page.add(gap(18));
        page.add(buildMetrics());
        page.add(gap(18));
        page.add(buildReportsAndStatus());
        page.add(gap(18));
        page.add(buildRecentApplications(openApplications));

        JScrollPane scroll = new JScrollPane(page);
        scroll.setBorder(BorderFactory.createEmptyBorder());
        scroll.getViewport().setOpaque(false);
        scroll.setOpaque(false);
        scroll.getVerticalScrollBar().setUnitIncrement(18);
        add(scroll, BorderLayout.CENTER);

        addHierarchyListener(event -> {
            if ((event.getChangeFlags() & HierarchyEvent.SHOWING_CHANGED) != 0 && isShowing()) {
                refresh();
            }
        });
        refreshButton.addActionListener(event -> refresh());
        exportButton.addActionListener(event -> exportApplications());
    }

    private JPanel buildHeading() {
        JPanel heading = new JPanel(new BorderLayout(18, 8));
        heading.setOpaque(false);

        JPanel copy = new JPanel();
        copy.setOpaque(false);
        copy.setLayout(new javax.swing.BoxLayout(copy, javax.swing.BoxLayout.Y_AXIS));
        JLabel title = new JLabel("Overview & Reports");
        title.setForeground(BLUE);
        title.setFont(title.getFont().deriveFont(Font.BOLD, 25f));
        JLabel subtitle = new JLabel("Current activity across students, internships, and applications.");
        subtitle.setForeground(MUTED);
        subtitle.setBorder(BorderFactory.createEmptyBorder(5, 0, 0, 0));
        copy.add(title);
        copy.add(subtitle);
        heading.add(copy, BorderLayout.WEST);

        JPanel actions = new JPanel(new FlowLayout(FlowLayout.RIGHT, 8, 0));
        actions.setOpaque(false);
        styleButton(refreshButton, false);
        actions.add(refreshButton);
        heading.add(actions, BorderLayout.EAST);

        errorLabel.setForeground(new Color(0xA53D3D));
        errorLabel.setFont(errorLabel.getFont().deriveFont(12f));
        errorLabel.setBorder(BorderFactory.createEmptyBorder(4, 0, 0, 0));
        JPanel wrapper = new JPanel(new BorderLayout());
        wrapper.setOpaque(false);
        wrapper.add(heading, BorderLayout.CENTER);
        wrapper.add(errorLabel, BorderLayout.SOUTH);
        return wrapper;
    }

    private JPanel buildMetrics() {
        JPanel metrics = new JPanel(new GridLayout(1, 4, 12, 0));
        metrics.setOpaque(false);
        String[] labels = {"Students", "Companies", "Open internships", "Applications"};
        String[] details = {
                "registered accounts",
                "partner companies",
                "currently accepting applications",
                "submitted records"
        };
        for (int i = 0; i < labels.length; i++) {
            JPanel card = sectionSurface();
            card.setLayout(new javax.swing.BoxLayout(card, javax.swing.BoxLayout.Y_AXIS));
            JLabel label = new JLabel(labels[i]);
            label.setForeground(MUTED);
            label.setFont(label.getFont().deriveFont(Font.PLAIN, 13f));
            JLabel value = new JLabel("...");
            value.setForeground(INK);
            value.setFont(value.getFont().deriveFont(Font.BOLD, 29f));
            value.setBorder(BorderFactory.createEmptyBorder(7, 0, 1, 0));
            JLabel detail = new JLabel(details[i]);
            detail.setForeground(MUTED);
            detail.setFont(detail.getFont().deriveFont(Font.PLAIN, 11f));
            card.add(label);
            card.add(value);
            card.add(detail);
            metricValues[i] = value;
            metricDetails[i] = detail;
            metrics.add(card);
        }
        return metrics;
    }

    private JPanel buildReportsAndStatus() {
        JPanel row = new JPanel(new GridLayout(1, 2, 12, 0));
        row.setOpaque(false);

        JPanel statusPanel = sectionSurface();
        statusPanel.setLayout(new javax.swing.BoxLayout(statusPanel, javax.swing.BoxLayout.Y_AXIS));
        statusPanel.add(sectionTitle("Application status"));
        statusPanel.add(gap(8));
        ApplicationStatus[] statuses = ApplicationStatus.values();
        for (int i = 0; i < statuses.length; i++) {
            JPanel statusRow = new JPanel(new BorderLayout(10, 0));
            statusRow.setOpaque(false);
            statusRow.setBorder(BorderFactory.createEmptyBorder(5, 0, 5, 0));
            JLabel name = new JLabel(statuses[i].name());
            name.setForeground(INK);
            name.setFont(name.getFont().deriveFont(Font.PLAIN, 12f));
            JLabel value = new JLabel("0", SwingConstants.RIGHT);
            value.setForeground(INK);
            value.setFont(value.getFont().deriveFont(Font.BOLD, 12f));
            JProgressBar bar = new JProgressBar(0, 100);
            bar.setStringPainted(false);
            bar.setBorderPainted(false);
            bar.setForeground(BLUE);
            bar.setBackground(new Color(0xE9EEF4));
            bar.setPreferredSize(new Dimension(95, 10));
            bar.getAccessibleContext().setAccessibleName(statuses[i].name() + " application count");
            JPanel countAndBar = new JPanel(new BorderLayout(10, 0));
            countAndBar.setOpaque(false);
            countAndBar.add(bar, BorderLayout.CENTER);
            countAndBar.add(value, BorderLayout.EAST);
            statusRow.add(name, BorderLayout.WEST);
            statusRow.add(countAndBar, BorderLayout.CENTER);
            statusPanel.add(statusRow);
            statusValues[i] = value;
            statusBars[i] = bar;
        }
        row.add(statusPanel);

        JPanel reportPanel = sectionSurface();
        reportPanel.setLayout(new BorderLayout(0, 10));
        reportPanel.add(sectionTitle("Reports"), BorderLayout.NORTH);
        JPanel reportCopy = new JPanel();
        reportCopy.setOpaque(false);
        reportCopy.setLayout(new javax.swing.BoxLayout(reportCopy, javax.swing.BoxLayout.Y_AXIS));
        JLabel reportTitle = new JLabel("Application register");
        reportTitle.setForeground(INK);
        reportTitle.setFont(reportTitle.getFont().deriveFont(Font.BOLD, 15f));
        reportCount.setForeground(MUTED);
        reportCount.setFont(reportCount.getFont().deriveFont(Font.PLAIN, 12f));
        reportCount.setBorder(BorderFactory.createEmptyBorder(6, 0, 14, 0));
        reportCopy.add(reportTitle);
        reportCopy.add(reportCount);
        styleButton(exportButton, true);
        reportCopy.add(exportButton);
        reportPanel.add(reportCopy, BorderLayout.CENTER);
        row.add(reportPanel);

        return row;
    }

    private JPanel buildRecentApplications(Runnable openApplications) {
        JPanel panel = sectionSurface();
        panel.setLayout(new BorderLayout(0, 12));
        JPanel header = new JPanel(new BorderLayout());
        header.setOpaque(false);
        header.add(sectionTitle("Recent applications"), BorderLayout.WEST);
        JButton viewAll = new JButton("Open applications");
        viewAll.setBorderPainted(false);
        viewAll.setContentAreaFilled(false);
        viewAll.setForeground(BLUE);
        viewAll.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        viewAll.addActionListener(event -> openApplications.run());
        header.add(viewAll, BorderLayout.EAST);
        panel.add(header, BorderLayout.NORTH);

        JTable table = new JTable(tableModel);
        table.setRowHeight(30);
        table.setFillsViewportHeight(true);
        table.setAutoCreateRowSorter(true);
        table.getTableHeader().setReorderingAllowed(false);
        table.setDefaultRenderer(Object.class, new PaddedCellRenderer(SwingConstants.LEFT));
        table.getColumnModel().getColumn(4).setCellRenderer(new StatusCellRenderer());
        JScrollPane tableScroll = new JScrollPane(table);
        tableScroll.setPreferredSize(new Dimension(660, 220));
        panel.add(tableScroll, BorderLayout.CENTER);
        return panel;
    }

    private JPanel sectionSurface() {
        JPanel panel = new JPanel();
        panel.setBackground(SURFACE);
        panel.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(LINE),
                BorderFactory.createEmptyBorder(17, 18, 17, 18)));
        panel.putClientProperty("FlatLaf.style", "arc: 14");
        return panel;
    }

    private JLabel sectionTitle(String text) {
        JLabel title = new JLabel(text);
        title.setForeground(INK);
        title.setFont(title.getFont().deriveFont(Font.BOLD, 16f));
        return title;
    }

    private JPanel gap(int height) {
        JPanel gap = new JPanel();
        gap.setOpaque(false);
        gap.setPreferredSize(new Dimension(1, height));
        gap.setMinimumSize(new Dimension(1, height));
        gap.setMaximumSize(new Dimension(Integer.MAX_VALUE, height));
        return gap;
    }

    private void refresh() {
        if (loading) {
            return;
        }
        loading = true;
        refreshButton.setEnabled(false);
        errorLabel.setText("Loading overview...");

        new SwingWorker<AdminOverviewData, Void>() {
            @Override
            protected AdminOverviewData doInBackground() throws ServiceException {
                return overviewService.loadOverview();
            }

            @Override
            protected void done() {
                loading = false;
                refreshButton.setEnabled(true);
                try {
                    showOverview(get());
                    errorLabel.setText(" ");
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    errorLabel.setText("Overview loading was interrupted.");
                } catch (ExecutionException ex) {
                    errorLabel.setText(messageOf(ex.getCause()));
                }
            }
        }.execute();
    }

    private void showOverview(AdminOverviewData data) {
        metricValues[0].setText(String.valueOf(data.studentCount()));
        metricValues[1].setText(String.valueOf(data.companyCount()));
        metricValues[2].setText(String.valueOf(data.openInternshipCount()));
        metricValues[3].setText(String.valueOf(data.applicationCount()));
        metricDetails[2].setText("of " + data.internshipCount() + " total listings");
        reportCount.setText(data.applicationCount() + " application record(s) available as CSV.");

        int max = data.applicationCounts().values().stream().mapToInt(Integer::intValue).max().orElse(0);
        for (int i = 0; i < ApplicationStatus.values().length; i++) {
            int count = data.applicationCounts().getOrDefault(ApplicationStatus.values()[i], 0);
            statusValues[i].setText(String.valueOf(count));
            statusBars[i].setMaximum(Math.max(max, 1));
            statusBars[i].setValue(count);
        }

        tableModel.setRowCount(0);
        for (ApplicationRecord application : data.recentApplications()) {
            tableModel.addRow(new Object[]{
                    application.getStudentName(),
                    application.getInternshipTitle(),
                    application.getCompanyName(),
                    application.getAppliedOn() == null
                            ? "Not available"
                            : application.getAppliedOn().toLocalDate().format(DATE_FORMAT),
                    application.getStatus().name()
            });
        }
        if (data.recentApplications().isEmpty()) {
            tableModel.addRow(new Object[]{"No applications have been submitted yet.", "", "", "", ""});
        }
    }

    private void exportApplications() {
        JFileChooser chooser = new JFileChooser();
        chooser.setDialogTitle("Save application report");
        chooser.setSelectedFile(Path.of("applications-" + LocalDate.now() + ".csv").toFile());
        if (chooser.showSaveDialog(this) != JFileChooser.APPROVE_OPTION) {
            return;
        }

        Path selected = chooser.getSelectedFile().toPath();
        Path destination = selected.toString().toLowerCase().endsWith(".csv")
                ? selected : Path.of(selected + ".csv");
        if (Files.exists(destination)
                && JOptionPane.showConfirmDialog(this,
                "Replace the existing file?\n" + destination.toAbsolutePath(),
                "Confirm overwrite", JOptionPane.YES_NO_OPTION, JOptionPane.WARNING_MESSAGE)
                != JOptionPane.YES_OPTION) {
            return;
        }
        exportButton.setEnabled(false);
        errorLabel.setText("Preparing application report...");

        new SwingWorker<Integer, Void>() {
            @Override
            protected Integer doInBackground() throws ServiceException, IOException {
                List<ApplicationRecord> applications = applicationService.listApplications(0, null);
                try (BufferedWriter writer = Files.newBufferedWriter(destination, StandardCharsets.UTF_8)) {
                    writer.write("Application ID,Student,Email,Course,Internship,Company,Applied on,Status");
                    writer.newLine();
                    for (ApplicationRecord application : applications) {
                        writeCsvRow(writer,
                                String.valueOf(application.getApplicationId()),
                                application.getStudentName(),
                                application.getStudentEmail(),
                                application.getCourse(),
                                application.getInternshipTitle(),
                                application.getCompanyName(),
                                application.getAppliedOn() == null
                                        ? "" : application.getAppliedOn().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME),
                                application.getStatus().name());
                    }
                }
                return applications.size();
            }

            @Override
            protected void done() {
                exportButton.setEnabled(true);
                try {
                    int count = get();
                    errorLabel.setText(" ");
                    JOptionPane.showMessageDialog(AdminOverviewPanel.this,
                            count + " application record(s) exported to:\n" + destination.toAbsolutePath(),
                            "Report exported", JOptionPane.INFORMATION_MESSAGE);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    errorLabel.setText("Report export was interrupted.");
                } catch (ExecutionException ex) {
                    errorLabel.setText("Could not export the application report: "
                            + messageOf(ex.getCause()));
                }
            }
        }.execute();
    }

    private static void writeCsvRow(BufferedWriter writer, String... values) throws IOException {
        for (int i = 0; i < values.length; i++) {
            if (i > 0) {
                writer.write(',');
            }
            String value = values[i] == null ? "" : values[i];
            if (value.matches("(?s)^\\s*[=+\\-@].*")) {
                value = "'" + value;
            }
            writer.write('"');
            writer.write(value.replace("\"", "\"\""));
            writer.write('"');
        }
        writer.newLine();
    }

    private static void styleButton(JButton button, boolean primary) {
        button.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        if (primary) {
            button.setBackground(BLUE);
            button.setForeground(Color.WHITE);
            button.setOpaque(true);
        }
    }

    private static String messageOf(Throwable cause) {
        return cause instanceof ServiceException
                ? cause.getMessage()
                : cause.getMessage() == null ? cause.toString() : cause.getMessage();
    }
}
