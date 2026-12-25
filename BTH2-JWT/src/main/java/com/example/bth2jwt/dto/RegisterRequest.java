package com.example.bth2jwt.dto;

// Password is Base64-encoded to match the existing BTH2 protocol.
public record RegisterRequest(String userName, String password) {}
