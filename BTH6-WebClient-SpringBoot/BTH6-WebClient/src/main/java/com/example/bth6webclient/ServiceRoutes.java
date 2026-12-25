package com.example.bth6webclient;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/** Explicit allowlist. No arbitrary URL, hostname or port is accepted from the browser. */
final class ServiceRoutes {
    enum Service { AUTH, PRODUCT, ORDER, REPORTING }
    record Route(Pattern path, Service service, Set<String> methods) {
        Route(String regex, Service service, String... methods) {
            this(Pattern.compile(regex), service, Set.of(methods));
        }
    }
    private static final List<Route> ROUTES = List.of(
        new Route("/login", Service.AUTH, "POST"),
        new Route("/register", Service.AUTH, "POST"),
        new Route("/auth", Service.AUTH, "GET"),
        new Route("/products", Service.PRODUCT, "GET", "POST"),
        new Route("/products/[1-9][0-9]*", Service.PRODUCT, "GET", "PUT", "DELETE"),
        new Route("/orders", Service.ORDER, "GET", "POST"),
        new Route("/orders/[1-9][0-9]*", Service.ORDER, "GET", "PUT", "DELETE"),
        new Route("/order_items", Service.ORDER, "GET", "POST"),
        new Route("/order_items/[1-9][0-9]*", Service.ORDER, "GET", "PUT", "DELETE"),
        new Route("/reports/(?:products|orders)", Service.REPORTING, "GET", "POST"),
        new Route("/reports/(?:products|orders)/[1-9][0-9]*", Service.REPORTING, "GET", "DELETE")
    );
    private ServiceRoutes() { }
    static Optional<Route> find(String rawPath) {
        return ROUTES.stream().filter(r -> r.path().matcher(rawPath).matches()).findFirst();
    }
}
