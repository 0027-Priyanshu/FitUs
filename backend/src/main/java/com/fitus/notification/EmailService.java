package com.fitus.notification;

public interface EmailService {

    void sendVerificationEmail(String toEmail, String displayName, String verificationLink);

    void sendPasswordResetEmail(String toEmail, String resetLink);
}
