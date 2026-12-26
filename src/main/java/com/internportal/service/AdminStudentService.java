package com.internportal.service;

import com.internportal.dao.AdminStudentDAO;
import com.internportal.model.AdminStudent;

import java.sql.SQLException;
import java.util.List;

/** Business access for the admin student directory. */
public class AdminStudentService {

    private static final String DB_ERROR =
            "Cannot reach the database. Check that MySQL is running and db.properties is correct.";

    private final AdminStudentDAO dao = new AdminStudentDAO();

    public List<AdminStudent> listStudents() throws ServiceException {
        try {
            return dao.findAll();
        } catch (SQLException e) {
            String state = e.getSQLState();
            if (state != null && state.startsWith("08")) {
                throw new ServiceException(DB_ERROR, e);
            }
            throw new ServiceException("Database error: " + e.getMessage(), e);
        }
    }
}
