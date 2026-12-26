package com.internportal.dao;

import com.internportal.model.AdminStudent;
import com.internportal.util.DBConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

/** Admin queries for the student directory. */
public class AdminStudentDAO {

    public List<AdminStudent> findAll() throws SQLException {
        String sql =
                "SELECT u.user_id, u.full_name, u.email, u.is_active, u.created_at, "
              + "s.phone, s.course, s.skills, s.resume_path, "
              + "(SELECT COUNT(*) FROM applications a WHERE a.student_id = u.user_id) AS application_count "
              + "FROM users u JOIN students s ON s.student_id = u.user_id "
              + "WHERE u.role = 'STUDENT' "
              + "ORDER BY u.created_at DESC, u.user_id DESC";

        List<AdminStudent> students = new ArrayList<>();
        try (Connection con = DBConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Timestamp registeredOn = rs.getTimestamp("created_at");
                students.add(new AdminStudent(
                        rs.getInt("user_id"),
                        rs.getString("full_name"),
                        rs.getString("email"),
                        rs.getString("phone"),
                        rs.getString("course"),
                        rs.getString("skills"),
                        rs.getString("resume_path"),
                        rs.getBoolean("is_active"),
                        rs.getInt("application_count"),
                        registeredOn == null ? null : registeredOn.toLocalDateTime()));
            }
        }
        return students;
    }
}
