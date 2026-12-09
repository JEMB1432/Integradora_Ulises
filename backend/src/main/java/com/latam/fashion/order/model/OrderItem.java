package com.latam.fashion.order.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "order_items")
public class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Column(nullable = false)
    private String sku;

    @Column(nullable = false)
    private String productNameCopy;

    @Column(nullable = false)
    private BigDecimal unitPriceCopy;

    @Column(nullable = false)
    private int quantity;
    @Column(columnDefinition = "TEXT")
    private String presentationSnapshot;
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.CHAR)
    @Column(length = 36)
    private String cartLineId;

    public OrderItem() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Order getOrder() { return order; }
    public void setOrder(Order order) { this.order = order; }
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getProductNameCopy() { return productNameCopy; }
    public void setProductNameCopy(String productNameCopy) { this.productNameCopy = productNameCopy; }
    public BigDecimal getUnitPriceCopy() { return unitPriceCopy; }
    public void setUnitPriceCopy(BigDecimal unitPriceCopy) { this.unitPriceCopy = unitPriceCopy; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    @JsonIgnore
    public String getPresentationSnapshot() { return presentationSnapshot; }
    public void setPresentationSnapshot(String value) { presentationSnapshot = value; }
    public void setCartLineId(String value) { cartLineId = value; }
}
