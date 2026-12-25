package com.example.productmanagement.controller;

import com.example.productmanagement.dto.*;
import com.example.productmanagement.service.ProductService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/products")
public class ProductController {
	private final ProductService products;

	public ProductController(ProductService products) {
		this.products = products;
	}

	@GetMapping
	public List<ProductResponse> list(Authentication auth) {
		return products.findAll().stream().map(p -> visible(p, auth)).toList();
	}

	@GetMapping("/{id}")
	public ProductResponse detail(@PathVariable Integer id, Authentication auth) {
		return visible(products.findOne(id), auth);
	}

    private ProductResponse visible(ProductResponse p, Authentication auth) {
        if (auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"))) return p;
        return new ProductResponse(p.id(), p.name(), p.description(), p.price(),
                p.quantity(), null, p.createdAt(), p.updatedAt());
    }

	@PostMapping
	public ResponseEntity<ProductResponse> add(@Valid @RequestBody ProductRequest input) {
		ProductResponse result = products.create(input);
		return ResponseEntity.created(URI.create("/products/" + result.id())).body(result);
	}

	@PutMapping("/{id}")
	public ProductResponse edit(@PathVariable Integer id, @Valid @RequestBody ProductRequest input) {
		return products.update(id, input);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> remove(@PathVariable Integer id) {
		products.delete(id);
		return ResponseEntity.noContent().build();
	}
}
