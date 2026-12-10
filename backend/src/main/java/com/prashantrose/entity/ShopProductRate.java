package com.prashantrose.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "shop_product_rates", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"shop_id", "product_id", "unit"})
})
public class ShopProductRate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shop_id", nullable = false)
    private Shop shop;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(name = "unit", nullable = false, length = 20)
    private String unit;

    @Column(name = "custom_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal customRate;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Shop getShop() { return shop; }
    public void setShop(Shop shop) { this.shop = shop; }
    public Product getProduct() { return product; }
    public void setProduct(Product product) { this.product = product; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public BigDecimal getCustomRate() { return customRate; }
    public void setCustomRate(BigDecimal customRate) { this.customRate = customRate; }
    public Instant getUpdatedAt() { return updatedAt; }
}
