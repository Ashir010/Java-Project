package com.internportal.model;

import java.time.LocalDateTime;

/** Student account and profile fields shown in the admin directory. */
public record AdminStudent(
        int studentId,
        String fullName,
        String email,
        String phone,
        String course,
        String skills,
        String resumePath,
        boolean active,
        int applicationCount,
        LocalDateTime registeredOn) {
}
