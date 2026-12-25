package com.example.bth6webclient;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** Static web client and same-origin bridge to the existing SOA services. */
@SpringBootApplication
public class Bth6WebClientApplication {

    public static void main(String[] args) {
        SpringApplication.run(Bth6WebClientApplication.class, args);
    }
}
