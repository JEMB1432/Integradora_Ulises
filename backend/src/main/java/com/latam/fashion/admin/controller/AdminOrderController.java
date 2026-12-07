package com.latam.fashion.admin.controller;

import com.latam.fashion.order.dto.OrderViews.AdminOrder;
import com.latam.fashion.order.dto.OrderViews.CustomerSearch;
import com.latam.fashion.order.dto.OrderViews.StatusUpdate;
import com.latam.fashion.order.dto.OrderViews.ReturnUpdate;
import com.latam.fashion.order.service.AdminOrders;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/orders")
public class AdminOrderController {
    private final AdminOrders orders;

    public AdminOrderController(AdminOrders orders) {
        this.orders = orders;
    }

    @GetMapping
    public List<AdminOrder> list(@RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return orders.list(page);
    }

    @PostMapping("/search")
    public List<AdminOrder> search(@Valid @RequestBody CustomerSearch search,
                                   @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return orders.search(search.email(), page);
    }

    @PutMapping("/{orderNumber}/status")
    public AdminOrder update(@PathVariable String orderNumber, @Valid @RequestBody StatusUpdate update) {
        return orders.update(orderNumber, update);
    }

    @PutMapping("/{orderNumber}/return-notes")
    public AdminOrder returnNotes(@PathVariable String orderNumber, @Valid @RequestBody ReturnUpdate update) {
        return orders.updateReturnNotes(orderNumber, update.notes());
    }
}
