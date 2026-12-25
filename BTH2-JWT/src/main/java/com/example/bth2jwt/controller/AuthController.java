package com.example.bth2jwt.controller;

import com.example.bth2jwt.dto.*;
import com.example.bth2jwt.entity.User;
import com.example.bth2jwt.repository.UserRepository;
import com.example.bth2jwt.service.JwtService;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
public class AuthController {
    private final UserRepository users;
    private final JwtService jwt;
    private final PasswordEncoder passwords;

    public AuthController(UserRepository users, JwtService jwt, PasswordEncoder passwords) {
        this.users = users;
        this.jwt = jwt;
        this.passwords = passwords;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        String name = request.userName() == null ? "" : request.userName().trim();
        if (!name.matches("[A-Za-z0-9_.-]{3,30}"))
            return error(HttpStatus.BAD_REQUEST, "Username must have 3-30 letters, digits, dots, underscores or hyphens");
        String password;
        try {
            password = decode(request.password());
        } catch (IllegalArgumentException ex) {
            return error(HttpStatus.BAD_REQUEST, "Invalid Base64 password");
        }
        if (password.length() < 8 || password.getBytes(StandardCharsets.UTF_8).length > 72)
            return error(HttpStatus.BAD_REQUEST, "Password must have at least 8 characters and at most 72 UTF-8 bytes");
        if (users.existsByUserName(name))
            return error(HttpStatus.CONFLICT, "Username already exists");
        User user = new User();
        user.setUserName(name);
        user.setPassword(passwords.encode(password));
        user.setToken(""); // Preserve compatibility with legacy non-null Token columns.
        user.setRole("CUSTOMER"); // Never accept a role from the public request.
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            return error(HttpStatus.CONFLICT, "Username or account data conflicts with the database");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("message", "Account created", "userName", name, "role", "CUSTOMER"));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        if (request.getUserName() == null)
            return error(HttpStatus.BAD_REQUEST, "Username required");
        String password;
        try {
            password = decode(request.getPassword());
        } catch (IllegalArgumentException ex) {
            return error(HttpStatus.BAD_REQUEST, "Invalid Base64 password");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            return error(HttpStatus.UNAUTHORIZED, "Incorrect username or password");
        User user = users.findByUserName(request.getUserName().trim()).orElse(null);
        if (user == null || !passwords.matches(password, user.getPassword()))
            return error(HttpStatus.UNAUTHORIZED, "Incorrect username or password");
        String role = user.getRole();
        if (!"ADMIN".equals(role) && !"CUSTOMER".equals(role))
            return error(HttpStatus.FORBIDDEN, "Account role is invalid");
        String token = jwt.generateToken(user.getUserName(), role);
        return ResponseEntity.ok(new LoginResponse("Dang nhap thanh cong", token, user.getUserName(), role));
    }

    @GetMapping("/auth")
    public ResponseEntity<?> auth(Authentication authentication) {
        String role = authentication.getAuthorities().iterator().next().getAuthority().substring(5);
        return ResponseEntity.ok(Map.of("valid", true, "userName", authentication.getName(), "role", role));
    }

    @GetMapping("/hello")
    public ResponseEntity<String> hello() {
        return ResponseEntity.ok("Hello World");
    }

    private static String decode(String value) {
        if (value == null || value.isBlank()) throw new IllegalArgumentException();
        return new String(Base64.getDecoder().decode(value), StandardCharsets.UTF_8);
    }

    private static ResponseEntity<Map<String, String>> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("message", message));
    }
}
