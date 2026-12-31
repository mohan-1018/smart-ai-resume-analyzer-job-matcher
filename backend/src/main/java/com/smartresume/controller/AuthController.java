package com.smartresume.controller;

import com.smartresume.model.AuthRequest;
import com.smartresume.model.AuthResponse;
import com.smartresume.model.User;
import com.smartresume.service.UserService;
import com.smartresume.util.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final JwtUtil jwtUtil;

    public AuthController(UserService userService, JwtUtil jwtUtil) {
        this.userService = userService;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        Optional<User> userOpt = userService.authenticate(request.getUsername(), request.getPassword());
        
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            String token = jwtUtil.generateToken(user.getUsername(), user.getRole());
            
            return ResponseEntity.ok(new AuthResponse(
                token,
                user.getUsername(),
                user.getRole(),
                user.getName(),
                "Login successful! Welcome back, " + user.getName()
            ));
        }
        
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(new AuthResponse(null, null, null, null, "Invalid username or password"));
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody AuthRequest request,
                                                  @RequestParam(defaultValue = "") String name,
                                                  @RequestParam(defaultValue = "") String email) {
        if (request.getUsername() == null || request.getPassword() == null ||
            request.getUsername().trim().isEmpty() || request.getPassword().trim().isEmpty()) {
            return ResponseEntity.badRequest()
                .body(new AuthResponse(null, null, null, null, "Username and password are required"));
        }

        String displayName = name.isEmpty() ? request.getUsername() : name;
        Optional<User> userOpt = userService.register(
            request.getUsername(), 
            request.getPassword(), 
            displayName, 
            email.isEmpty() ? request.getUsername() + "@example.com" : email
        );
        
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            String token = jwtUtil.generateToken(user.getUsername(), user.getRole());
            
            return ResponseEntity.status(HttpStatus.CREATED)
                .body(new AuthResponse(
                    token,
                    user.getUsername(),
                    user.getRole(),
                    user.getName(),
                    "Registration successful! Welcome, " + user.getName()
                ));
        }
        
        return ResponseEntity.status(HttpStatus.CONFLICT)
            .body(new AuthResponse(null, null, null, null, "Username already exists"));
    }

    @PostMapping("/verify")
    public ResponseEntity<AuthResponse> verifyToken(@RequestHeader("Authorization") String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new AuthResponse(null, null, null, null, "Invalid token format"));
        }
        
        String token = authHeader.substring(7);
        if (jwtUtil.isTokenValid(token)) {
            String username = jwtUtil.extractUsername(token);
            String role = jwtUtil.extractRole(token);
            Optional<User> userOpt = userService.findByUsername(username);
            
            if (userOpt.isPresent()) {
                User user = userOpt.get();
                return ResponseEntity.ok(new AuthResponse(token, username, role, user.getName(), "Token is valid"));
            }
        }
        
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
            .body(new AuthResponse(null, null, null, null, "Token is invalid or expired"));
    }
}

