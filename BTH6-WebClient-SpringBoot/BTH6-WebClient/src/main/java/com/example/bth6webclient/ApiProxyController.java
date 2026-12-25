package com.example.bth6webclient;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Forwards original JSON/status and JWT; all business logic remains in BTH2–BTH5. */
@RestController
public class ApiProxyController {
    private final int authPort;
    private final int productPort;
    private final int orderPort;
    private final int reportingPort;

    public ApiProxyController(@Value("${soa.services.auth-port}") int authPort,
                              @Value("${soa.services.product-port}") int productPort,
                              @Value("${soa.services.order-port}") int orderPort,
                              @Value("${soa.services.reporting-port}") int reportingPort) {
        this.authPort = authPort;
        this.productPort = productPort;
        this.orderPort = orderPort;
        this.reportingPort = reportingPort;
    }

    @RequestMapping("/api/**")
    public ResponseEntity<byte[]> proxy(HttpServletRequest request) {
        if (request.getQueryString() != null) {
            return error(400, "API này không hỗ trợ query parameters.");
        }
        String uri = request.getRequestURI();
        String prefix = request.getContextPath() + "/api";
        if (!uri.startsWith(prefix + "/")) {
            return error(404, "Endpoint không được phép.");
        }
        String path = uri.substring(prefix.length());
        var route = ServiceRoutes.find(path).orElse(null);
        if (route == null) {
            return error(404, "Endpoint không được phép.");
        }
        String method = request.getMethod();
        if (!route.methods().contains(method)) {
            return error(405, "Phương thức không được phép.");
        }
        if (request.getContentLengthLong() > ProxyTransport.MAX_REQUEST_BYTES) {
            return error(413, "Dữ liệu yêu cầu quá lớn.");
        }
        int port = switch (route.service()) {
            case AUTH -> authPort;
            case PRODUCT -> productPort;
            case ORDER -> orderPort;
            case REPORTING -> reportingPort;
        };
        byte[] body;
        try {
            body = request.getInputStream().readNBytes(ProxyTransport.MAX_REQUEST_BYTES + 1);
        } catch (IOException ex) {
            return error(400, "Không đọc được dữ liệu yêu cầu.");
        }
        if (body.length > ProxyTransport.MAX_REQUEST_BYTES) {
            return error(413, "Dữ liệu yêu cầu quá lớn.");
        }
        if (body.length > 0) {
            String contentType = request.getContentType();
            if (contentType == null || !contentType.split(";")[0].trim().toLowerCase(Locale.ROOT).equals("application/json")) {
                return error(415, "Yêu cầu Content-Type: application/json.");
            }
            if (method.equals("GET")) {
                return error(400, "GET không nhận nội dung yêu cầu.");
            }
        }
        try {
            var result = ProxyTransport.forward(port, path, method, body, request.getHeader("Authorization"));
            if (result.status() == 204 || result.status() == 304) {
                return ResponseEntity.status(result.status()).build();
            }
            return ResponseEntity.status(result.status())
                .header(HttpHeaders.CONTENT_TYPE, result.contentType())
                .body(result.body());
        } catch (IOException | IllegalArgumentException ex) {
            return error(502, "Không kết nối được service cổng " + port + ". Hãy kiểm tra ứng dụng Spring Boot.");
        }
    }

    // Messages passed here are fixed application strings (never raw upstream/user input).
    private ResponseEntity<byte[]> error(int status, String message) {
        byte[] body = ("{\"message\":\"" + message + "\"}").getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.status(status)
            .contentType(new MediaType("application", "json", StandardCharsets.UTF_8))
            .body(body);
    }
}
