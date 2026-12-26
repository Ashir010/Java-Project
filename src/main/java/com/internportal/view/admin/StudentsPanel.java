package com.internportal.view.admin;

import com.internportal.model.AdminStudent;
import com.internportal.service.AdminStudentService;
import com.internportal.service.ServiceException;
import com.internportal.view.common.BaseTablePanel;
import com.internportal.view.common.ResumeOpener;

import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTextArea;
import java.awt.BorderLayout;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.event.HierarchyEvent;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** Searchable admin directory for registered students and their profiles. */
public class StudentsPanel extends BaseTablePanel<AdminStudent> {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy");
    private final AdminStudentService service = new AdminStudentService();
    private final JLabel profileHeading = new JLabel("Select a student to view profile details.");
    private final JTextArea profileDetails = new JTextArea(3, 40);
    private final JButton resumeButton;

    public StudentsPanel() {
        super(new String[]{"Student", "Email", "Course", "Phone", "Applications", "Resume", "Account"});

        getTable().setAutoCreateRowSorter(true);
        getTable().getColumnModel().getColumn(0).setPreferredWidth(170);
        getTable().getColumnModel().getColumn(1).setPreferredWidth(210);
        getTable().getColumnModel().getColumn(4).setPreferredWidth(90);

        setDetailComponent(buildProfileDetails());
        addToolbarButton("View Profile", this::showProfile);
        resumeButton = addToolbarButton("Open Resume", this::openResume);
        resumeButton.setEnabled(false);
        addToolbarButton("Refresh", this::refresh);

        getTable().getSelectionModel().addListSelectionListener(event -> {
            if (!event.getValueIsAdjusting()) {
                updateSelection();
            }
        });
        addHierarchyListener(event -> {
            if ((event.getChangeFlags() & HierarchyEvent.SHOWING_CHANGED) != 0 && isShowing()) {
                refresh();
            }
        });
        updateSelection();
        refresh();
    }

    @Override
    protected List<AdminStudent> loadItems() throws ServiceException {
        return service.listStudents();
    }

    @Override
    protected Object[] toRow(AdminStudent student) {
        return new Object[]{
                student.fullName(),
                student.email(),
                display(student.course()),
                display(student.phone()),
                student.applicationCount(),
                hasResume(student) ? "Uploaded" : "Not uploaded",
                student.active() ? "Active" : "Inactive"
        };
    }

    @Override
    protected void onLoaded() {
        updateSelection();
    }

    private JPanel buildProfileDetails() {
        profileHeading.setFont(profileHeading.getFont().deriveFont(Font.BOLD, 13f));
        profileDetails.setEditable(false);
        profileDetails.setLineWrap(true);
        profileDetails.setWrapStyleWord(true);
        profileDetails.setOpaque(false);
        profileDetails.setFont(profileDetails.getFont().deriveFont(12f));

        JPanel details = new JPanel(new BorderLayout(0, 5));
        details.setOpaque(false);
        details.setBorder(BorderFactory.createEmptyBorder(0, 0, 8, 0));
        details.add(profileHeading, BorderLayout.NORTH);
        JScrollPane scroll = new JScrollPane(profileDetails);
        scroll.setBorder(BorderFactory.createEmptyBorder());
        scroll.setPreferredSize(new Dimension(400, 58));
        details.add(scroll, BorderLayout.CENTER);
        return details;
    }

    private void updateSelection() {
        AdminStudent student = getSelectedItem();
        boolean selected = student != null;
        resumeButton.setEnabled(selected && hasResume(student));
        if (!selected) {
            profileHeading.setText("Select a student to view profile details.");
            profileDetails.setText("");
            return;
        }

        profileHeading.setText(student.fullName() + "  |  " + student.email());
        profileDetails.setText("Phone: " + display(student.phone())
                + "    Course: " + display(student.course())
                + "    Applications: " + student.applicationCount()
                + "    Registered: " + dateOf(student.registeredOn())
                + "\nSkills: " + display(student.skills()));
        profileDetails.setCaretPosition(0);
    }

    private void showProfile() {
        AdminStudent student = getSelectedItem();
        if (student == null) {
            showInfo("Select a student first.");
            return;
        }

        String details = "Name: " + student.fullName()
                + "\nEmail: " + student.email()
                + "\nPhone: " + display(student.phone())
                + "\nCourse: " + display(student.course())
                + "\nSkills: " + display(student.skills())
                + "\nApplications: " + student.applicationCount()
                + "\nResume: " + (hasResume(student) ? "Uploaded" : "Not uploaded")
                + "\nAccount: " + (student.active() ? "Active" : "Inactive")
                + "\nRegistered: " + dateOf(student.registeredOn());
        JTextArea area = new JTextArea(details);
        area.setEditable(false);
        area.setLineWrap(true);
        area.setWrapStyleWord(true);
        area.setCaretPosition(0);
        JScrollPane scroll = new JScrollPane(area);
        scroll.setPreferredSize(new Dimension(440, 250));
        JOptionPane.showMessageDialog(this, scroll, "Student Profile", JOptionPane.INFORMATION_MESSAGE);
    }

    private void openResume() {
        AdminStudent student = getSelectedItem();
        if (student == null) {
            showInfo("Select a student first.");
            return;
        }
        if (!hasResume(student)) {
            showInfo(student.fullName() + " has not uploaded a resume yet.");
            return;
        }
        ResumeOpener.open(this, student.resumePath());
    }

    private static boolean hasResume(AdminStudent student) {
        return student.resumePath() != null && !student.resumePath().isBlank();
    }

    private static String display(String value) {
        return value == null || value.isBlank() ? "Not provided" : value;
    }

    private static String dateOf(LocalDateTime value) {
        return value == null ? "Not available" : value.toLocalDate().format(DATE_FORMAT);
    }
}
