package com.example.bth6webclient;

import java.io.IOException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Local-only server, with same-origin restrictions and non-cacheable JWT responses. */
@Component
public class LocalClientFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("Content-Security-Policy",
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            + "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
        String localhost = "localhost:" + req.getLocalPort();
        String loopback = "127.0.0.1:" + req.getLocalPort();
        String host = req.getHeader("Host");
        String origin = req.getHeader("Origin");
        boolean localHost = localhost.equalsIgnoreCase(host) || loopback.equals(host);
        boolean sameOrigin = origin == null || ("http://" + host).equalsIgnoreCase(origin);
        if (!localHost || !sameOrigin) {
            res.setStatus(403);
            res.setCharacterEncoding("UTF-8");
            res.setContentType("application/json");
            res.getWriter().write("{\"message\":\"Chỉ chấp nhận yêu cầu từ client local cùng origin.\"}");
            return;
        }
        chain.doFilter(req, res);
    }
}
