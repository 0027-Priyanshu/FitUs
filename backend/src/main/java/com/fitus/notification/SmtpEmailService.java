package com.fitus.notification;

import com.fitus.config.FitUsProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * SMTP email sender delivering to Mailpit locally (port 1025 / UI 8025)
 * and configured SMTP in production. Never logs tokens or reset links.
 */
@Service
public class SmtpEmailService implements EmailService {

    private static final Logger log = LoggerFactory.getLogger(SmtpEmailService.class);

    private final JavaMailSender mailSender;
    private final FitUsProperties properties;

    public SmtpEmailService(JavaMailSender mailSender, FitUsProperties properties) {
        this.mailSender = mailSender;
        this.properties = properties;
    }

    @Override
    public void sendVerificationEmail(String toEmail, String displayName, String verificationLink) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(properties.mail().from());
        msg.setTo(toEmail);
        msg.setSubject("Verify your FitUs account");
        msg.setText(
                "Hi " + displayName + ",\n\n"
                        + "Welcome to FitUs! Please verify your email address using the link below:\n\n"
                        + verificationLink + "\n\n"
                        + "This link expires in 24 hours and can only be used once.\n\n"
                        + "If you did not create a FitUs account, you can safely ignore this email.\n"
        );
        dispatch(msg, "verification");
    }

    @Override
    public void sendPasswordResetEmail(String toEmail, String resetLink) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(properties.mail().from());
        msg.setTo(toEmail);
        msg.setSubject("Reset your FitUs password");
        msg.setText(
                "Hello,\n\n"
                        + "We received a request to reset your FitUs password. Use the link below:\n\n"
                        + resetLink + "\n\n"
                        + "This link expires in 30 minutes and can only be used once.\n\n"
                        + "If you did not request a password reset, you can safely ignore this email.\n"
        );
        dispatch(msg, "password-reset");
    }

    private void dispatch(SimpleMailMessage msg, String kind) {
        try {
            mailSender.send(msg);
            log.info("Dispatched {} email successfully", kind);
        } catch (Exception ex) {
            log.warn("Failed to deliver {} email via SMTP (is Mailpit running?): {}", kind, ex.getClass().getSimpleName());
        }
    }
}
