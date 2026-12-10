package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.entity.Product;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.RoundingMode;
import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final AuditService auditService;

    public ProductService(ProductRepository productRepository, AuditService auditService) {
        this.productRepository = productRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<ProductDto> listProducts(boolean activeOnly) {
        List<Product> products = activeOnly
                ? productRepository.findByActiveTrueOrderByNameAsc()
                : productRepository.findAllByOrderByNameAsc();
        return products.stream().map(this::toDto).toList();
    }

    @Transactional
    public ProductDto createProduct(ProductRequest req) {
        String unit = normalizeUnit(req.defaultUnit());
        Product p = new Product();
        p.setName(req.name().trim());
        p.setDefaultUnit(unit);
        p.setDefaultRate(req.defaultRate().setScale(2, RoundingMode.HALF_UP));
        p.setActive(req.active() == null || req.active());
        Product saved = productRepository.save(p);
        auditService.record("PRODUCT_CREATED", "PRODUCT", String.valueOf(saved.getId()),
                "Added rose product: " + saved.getName());
        return toDto(saved);
    }

    @Transactional
    public ProductDto updateProduct(Long id, ProductRequest req) {
        Product p = productRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found."));
        p.setName(req.name().trim());
        p.setDefaultUnit(normalizeUnit(req.defaultUnit()));
        p.setDefaultRate(req.defaultRate().setScale(2, RoundingMode.HALF_UP));
        if (req.active() != null) {
            p.setActive(req.active());
        }
        Product saved = productRepository.save(p);
        auditService.record("PRODUCT_UPDATED", "PRODUCT", String.valueOf(saved.getId()),
                "Updated rose product: " + saved.getName());
        return toDto(saved);
    }

    public static String normalizeUnit(String unit) {
        String u = unit == null ? "" : unit.trim().toUpperCase();
        if (!"FLOWERS".equals(u) && !"BUNDLES".equals(u)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNIT",
                    "Unit must be either FLOWERS or BUNDLES.");
        }
        return u;
    }

    private ProductDto toDto(Product p) {
        return new ProductDto(p.getId(), p.getName(), p.getDefaultUnit(), p.getDefaultRate(), p.isActive());
    }
}
