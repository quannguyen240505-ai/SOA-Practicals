package com.example.bth6webclient;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URI;
import java.util.Locale;

/** JDK-only HTTP transport. No automatic redirects or retry of failed writes. */
final class ProxyTransport {
    static final int MAX_REQUEST_BYTES = 1024 * 1024;
    static final int MAX_RESPONSE_BYTES = 16 * 1024 * 1024;
    record Result(int status, String contentType, byte[] body) {}
    private ProxyTransport() { }

    static Result forward(int port, String path, String method, byte[] body, String authorization) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) URI
                .create("http://127.0.0.1:" + port + path).toURL().openConnection(Proxy.NO_PROXY);
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(15000);
            connection.setRequestMethod(method);
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Accept-Encoding", "identity");
            connection.setUseCaches(false);
            if (authorization != null && !authorization.isBlank()) {
                connection.setRequestProperty("Authorization", authorization);
            }
            if (body.length != 0) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                // Fixed-length streaming also prevents automatic replay of a POST body.
                connection.setFixedLengthStreamingMode(body.length);
                try (var out = connection.getOutputStream()) {
                    out.write(body);
                }
            }
            int status = connection.getResponseCode();
            String type = connection.getContentType();
            // Never interpret an upstream HTML error page as active client-origin HTML.
            if (type == null || !type.toLowerCase(Locale.ROOT).split(";")[0].trim().matches("application/(?:json|[a-z0-9.+-]+\\+json)")) {
                type = "text/plain; charset=UTF-8";
            }
            InputStream source = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            byte[] response;
            if (source == null) {
                response = new byte[0];
            } else {
                try (source) {
                    response = source.readNBytes(MAX_RESPONSE_BYTES + 1);
                }
            }
            if (response.length > MAX_RESPONSE_BYTES) {
                throw new IOException("Response too large");
            }
            return new Result(status, type, response);
        } finally {
            connection.disconnect();
        }
    }
}
