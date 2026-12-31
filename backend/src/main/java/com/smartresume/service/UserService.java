package com.smartresume.service;

import com.smartresume.model.User;
import com.smartresume.repository.UserRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;

    private static final String DEFAULT_USER_USERNAME = "user";
    private static final String DEFAULT_USER_PASSWORD = "user123";
    private static final String DEFAULT_ADMIN_USERNAME = "admin";
    private static final String DEFAULT_ADMIN_PASSWORD = "admin123";

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @PostConstruct
    public void seedDefaultUsers() {
        if (userRepository.findByUsername(DEFAULT_USER_USERNAME).isEmpty()) {
            userRepository.save(new User(
                UUID.randomUUID().toString(),
                DEFAULT_USER_USERNAME,
                hashPassword(DEFAULT_USER_PASSWORD),
                "user",
                "Demo Candidate",
                "user@example.com"
            ));
        }
        if (userRepository.findByUsername(DEFAULT_ADMIN_USERNAME).isEmpty()) {
            userRepository.save(new User(
                UUID.randomUUID().toString(),
                DEFAULT_ADMIN_USERNAME,
                hashPassword(DEFAULT_ADMIN_PASSWORD),
                "admin",
                "Demo Recruiter",
                "admin@example.com"
            ));
        }
    }

    public Optional<User> authenticate(String username, String password) {
        String hashedInput = hashPassword(password);
        return userRepository.findByUsername(username)
                .filter(u -> u.getPassword().equals(hashedInput));
    }

    public Optional<User> register(String username, String password, String name, String email) {
        if (userRepository.findByUsername(username).isPresent()) {
            return Optional.empty(); // Username already exists
        }
        User newUser = new User(
            UUID.randomUUID().toString(),
            username,
            hashPassword(password),
            "user",
            name,
            email
        );
        return Optional.of(userRepository.save(newUser));
    }

    public Optional<User> findById(String id) {
        return userRepository.findById(id);
    }

    public Optional<User> findByUsername(String username) {
        return userRepository.findByUsername(username);
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public long getUserCount() {
        return userRepository.count();
    }

    public static String hashPassword(String password) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(password.getBytes());
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }
}
