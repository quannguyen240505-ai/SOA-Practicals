package com.example.bth6webclient;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import static org.junit.jupiter.api.Assertions.*;

/**
 * Real embedded Spring Boot HTTP server + four fake upstream services, on free
 * local ports.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ClientIntegrationTest {
	record Call(String method, String path, String auth, String body) {
	}

	static final Map<String, Call> calls = new ConcurrentHashMap<>();
	static final HttpServer auth = start("auth");
	static final HttpServer product = start("product");
	static final HttpServer order = start("order");
	static final HttpServer reporting = start("reporting");
	static final HttpClient http = HttpClient.newHttpClient();

	@Value("${local.server.port}")
	int port;

	@DynamicPropertySource
	static void ports(DynamicPropertyRegistry r) {
		r.add("soa.services.auth-port", () -> auth.getAddress().getPort());
		r.add("soa.services.product-port", () -> product.getAddress().getPort());
		r.add("soa.services.order-port", () -> order.getAddress().getPort());
		r.add("soa.services.reporting-port", () -> reporting.getAddress().getPort());
	}

	static HttpServer start(String service) {
		try {
			var s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
			s.createContext("/", ex -> handle(ex, service));
			s.start();
			return s;
		} catch (IOException e) {
			throw new ExceptionInInitializerError(e);
		}
	}

	static void handle(HttpExchange ex, String service) throws IOException {
		String path = ex.getRequestURI().getPath();
		String method = ex.getRequestMethod();
		String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
		String authorization = ex.getRequestHeaders().getFirst("Authorization");
		calls.put(service + ":" + method + ":" + path, new Call(method, path, authorization, body));
		int code = 200;
		String content = "{\"service\":\"" + service + "\"}";
		String contentType = "application/json";
		if (path.equals("/login")) {
			content = "{\"token\":\"test-jwt\",\"userName\":\"tester\",\"role\":\"CUSTOMER\"}";
		} else if (path.equals("/register")) {
                        code = 201;
                        content = "{\"message\":\"Registered\"}";
                } else if (path.equals("/reports/orders/997")) {
                        code = 403;
                        content = "{\"message\":\"Access denied\"}";
                } else if ("DELETE".equals(method)) {
			code = 204;
			content = "";
		} else if (path.equals("/orders/999")) {
			code = 409;
			content = "{\"message\":\"conflict\"}";
		} else if (path.equals("/orders/998")) {
			code = 500;
			contentType = "text/html";
			content = "<html>upstream error</html>";
		} else if (path.equals("/orders/997")) {
			code = 401;
			content = "{\"message\":\"Unauthorized\"}";
		} else if ("POST".equals(method)) {
			code = 201;
		}
		ex.getResponseHeaders().set("Content-Type", contentType);
		byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
		ex.sendResponseHeaders(code, code == 204 ? -1 : bytes.length);
		if (code != 204)
			ex.getResponseBody().write(bytes);
		ex.close();
	}

	@AfterAll
	static void shutdown() {
		for (var s : new HttpServer[] { auth, product, order, reporting })
			s.stop(0);
	}

	HttpResponse<String> request(String method, String path, String json, String origin) throws Exception {
		var b = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).header("Authorization",
				"Bearer test-jwt");
		if (origin != null)
			b.header("Origin", origin);
		if (json != null)
			b.header("Content-Type", "application/json");
		b.method(method,
				json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
		return http.send(b.build(), HttpResponse.BodyHandlers.ofString());
	}

	@Test
	void servesFrontendAndHeaders() throws Exception {
		var index = request("GET", "/", null, null);
		assertEquals(200, index.statusCode());
		assertTrue(index.body().contains("SOA Retail"));
		assertTrue(index.headers().firstValue("Content-Security-Policy").isPresent());
		assertEquals("no-store", index.headers().firstValue("Cache-Control").orElseThrow());
		assertEquals(200, request("GET", "/assets/app.js", null, null).statusCode());
		assertEquals(200, request("GET", "/assets/style.css", null, null).statusCode());
		assertEquals(404, request("GET", "/server.py", null, null).statusCode());
	}

	@Test
	void forwardsEveryServiceAndOriginalPayload() throws Exception {
		String login = "{\"userName\":\"tester\",\"password\":\"dGVzdA==\"}";
		var logged = request("POST", "/api/login", login, null);
		assertEquals(200, logged.statusCode());
		assertTrue(logged.body().contains("test-jwt"));
		assertEquals(login, calls.get("auth:POST:/login").body());
		for (String[] pair : new String[][] { { "/auth", "auth" }, { "/products", "product" },
				{ "/products/1", "product" }, { "/orders", "order" }, { "/orders/1", "order" },
				{ "/order_items/1", "order" }, { "/reports/orders", "reporting" },
				{ "/reports/products/1", "reporting" } }) {
			var res = request("GET", "/api" + pair[0], null, null);
			assertEquals(200, res.statusCode(), pair[0]);
			assertTrue(res.body().contains(pair[1]));
			assertEquals("Bearer test-jwt", calls.get(pair[1] + ":GET:" + pair[0]).auth());
		}
		String orderJson = "{\"customerName\":\"Test\",\"customerEmail\":\"test@example.com\",\"items\":[{\"productId\":1,\"quantity\":2}]}";
		assertEquals(201, request("POST", "/api/orders", orderJson, null).statusCode());
		assertEquals(orderJson, calls.get("order:POST:/orders").body());
		assertEquals(201, request("POST", "/api/order_items", "{\"orderId\":1,\"productId\":1,\"quantity\":2}", null)
				.statusCode());
		assertEquals(200, request("PUT", "/api/order_items/1", "{\"productId\":1,\"quantity\":3}", null).statusCode());
		assertEquals(200, request("PUT", "/api/orders/1", "{\"status\":\"completed\"}", null).statusCode());
		assertEquals(201, request("POST", "/api/reports/orders", "{\"orderId\":1}", null).statusCode());
		assertEquals(201,
				request("POST", "/api/reports/products", "{\"orderReportId\":1,\"productId\":1}", null).statusCode());
		assertEquals(204, request("DELETE", "/api/order_items/1", null, null).statusCode());
		assertEquals(204, request("DELETE", "/api/orders/1", null, null).statusCode());
	}

	@Test
	void preservesErrorsAndRejectsDisallowedRequests() throws Exception {
		assertEquals(409, request("GET", "/api/orders/999", null, null).statusCode());
		assertEquals(401, request("GET", "/api/orders/997", null, null).statusCode());
		var html = request("GET", "/api/orders/998", null, null);
		assertEquals(500, html.statusCode());
		assertTrue(html.headers().firstValue("Content-Type").orElse("").startsWith("text/plain"));
		assertEquals(405, request("PATCH", "/api/products/1", "{}", null).statusCode());
		assertEquals(404, request("GET", "/api/unknown", null, null).statusCode());
		assertEquals(400, request("GET", "/api/products?x=1", null, null).statusCode());
		assertEquals(403, request("GET", "/api/orders", null, "https://example.com").statusCode());
		assertEquals(200, request("GET", "/api/orders", null, "http://127.0.0.1:" + port).statusCode());
	}

        @Test
        void forwardsRegistrationAndLoginRole() throws Exception {
                String registration =
                        "{\"userName\":\"newcustomer\",\"password\":\"dGVzdA==\"}";

                var registered = request(
                        "POST", "/api/register", registration, null);

                assertEquals(201, registered.statusCode());
                assertEquals(registration,
                        calls.get("auth:POST:/register").body());

                var logged = request(
                        "POST", "/api/login",
                        "{\"userName\":\"tester\",\"password\":\"dGVzdA==\"}",
                        null);

                assertEquals(200, logged.statusCode());
                assertTrue(logged.body().contains("\"role\":\"CUSTOMER\""));
                assertTrue(logged.body().contains("\"userName\":\"tester\""));
                assertTrue(logged.body().contains("test-jwt"));
        }

        @Test
        void forwardsProductManagementRequests() throws Exception {
                String productJson =
                        "{\"name\":\"Test product\",\"price\":120000,\"costPrice\":80000,\"quantity\":10}";

                assertEquals(201,
                        request("POST", "/api/products", productJson, null)
                                .statusCode());

                assertEquals(productJson,
                        calls.get("product:POST:/products").body());

                assertEquals(200,
                        request("PUT", "/api/products/1", productJson, null)
                                .statusCode());

                assertEquals(productJson,
                        calls.get("product:PUT:/products/1").body());

                assertEquals("Bearer test-jwt",
                        calls.get("product:PUT:/products/1").auth());

                assertEquals(204,
                        request("DELETE", "/api/products/1", null, null)
                                .statusCode());
        }

        @Test
        void servesModularJavaScript() throws Exception {
                String[] modules = {
                        "components/dialog.js",
                        "components/sidebar.js",
                        "components/ui.js",
                        "core/actions.js",
                        "core/api.js",
                        "core/data.js",
                        "core/router.js",
                        "core/state.js",
                        "modules/auth.js",
                        "modules/cart.js",
                        "modules/dashboard.js",
                        "modules/orders.js",
                        "modules/products.js",
                        "modules/reports.js",
                        "utils/format.js"
                };

                for (String module : modules) {
                        assertEquals(200,
                                request("GET", "/assets/js/" + module,
                                        null, null).statusCode(),
                                module);
                }
        }

        @Test
        void preservesForbiddenResponse() throws Exception {
                var response = request(
                        "GET", "/api/reports/orders/997", null, null);

                assertEquals(403, response.statusCode());
                assertTrue(response.body().contains("Access denied"));
        }
}
