package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.entity.Expense;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.ExpenseRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Service
public class ExpenseService {

    private static final Set<String> VALID_CATEGORIES = Set.of(
            "LABOUR", "TRANSPORTATION", "PACKAGING", "ELECTRICITY", "WATER",
            "FERTILIZERS", "MEDICINES", "FARM_MAINTENANCE", "OTHER"
    );

    private final ExpenseRepository expenseRepository;
    private final AuditService auditService;

    public ExpenseService(ExpenseRepository expenseRepository, AuditService auditService) {
        this.expenseRepository = expenseRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<ExpenseDto> listExpenses(LocalDate fromDate, LocalDate toDate, String category) {
        List<Expense> expenses = (fromDate != null && toDate != null)
                ? expenseRepository.findByDeletedFalseAndExpenseDateBetweenOrderByExpenseDateDescIdDesc(fromDate, toDate)
                : expenseRepository.findByDeletedFalseOrderByExpenseDateDescIdDesc();

        String cat = category == null ? "" : category.trim().toUpperCase();
        return expenses.stream()
                .filter(e -> fromDate == null || !e.getExpenseDate().isBefore(fromDate))
                .filter(e -> toDate == null || !e.getExpenseDate().isAfter(toDate))
                .filter(e -> cat.isEmpty() || "ALL".equals(cat) || cat.equals(e.getCategory()))
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public ExpenseDto createExpense(ExpenseRequest req) {
        String cat = normalizeCategory(req.category());
        String method = SaleService.normalizePaymentMethod(req.paymentMethod());

        Expense e = new Expense();
        e.setExpenseDate(req.expenseDate() != null ? req.expenseDate() : LocalDate.now());
        e.setCategory(cat);
        e.setDescription(req.description().trim());
        e.setAmount(req.amount().setScale(2, RoundingMode.HALF_UP));
        e.setPaymentMethod(method);
        e.setNotes(req.notes() != null ? req.notes().trim() : "");
        Expense saved = expenseRepository.save(e);

        auditService.record("EXPENSE_CREATED", "EXPENSE", String.valueOf(saved.getId()),
                "Recorded " + cat + " expense: " + saved.getDescription() + " (₹" + saved.getAmount() + ")");
        return toDto(saved);
    }

    @Transactional
    public ExpenseDto updateExpense(Long id, ExpenseRequest req) {
        Expense e = expenseRepository.findById(id)
                .filter(x -> !x.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EXPENSE_NOT_FOUND", "Expense record not found."));

        e.setExpenseDate(req.expenseDate() != null ? req.expenseDate() : e.getExpenseDate());
        e.setCategory(normalizeCategory(req.category()));
        e.setDescription(req.description().trim());
        e.setAmount(req.amount().setScale(2, RoundingMode.HALF_UP));
        e.setPaymentMethod(SaleService.normalizePaymentMethod(req.paymentMethod()));
        e.setNotes(req.notes() != null ? req.notes().trim() : "");
        Expense saved = expenseRepository.save(e);

        auditService.record("EXPENSE_UPDATED", "EXPENSE", String.valueOf(saved.getId()),
                "Updated expense: " + saved.getDescription() + " (₹" + saved.getAmount() + ")");
        return toDto(saved);
    }

    @Transactional
    public void deleteExpense(Long id) {
        Expense e = expenseRepository.findById(id)
                .filter(x -> !x.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EXPENSE_NOT_FOUND", "Expense record not found."));
        e.setDeleted(true);
        expenseRepository.save(e);
        auditService.record("EXPENSE_DELETED", "EXPENSE", String.valueOf(id),
                "Soft-deleted expense: " + e.getDescription());
    }

    private String normalizeCategory(String category) {
        String c = category == null ? "" : category.trim().toUpperCase().replace(" ", "_");
        if (!VALID_CATEGORIES.contains(c)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXPENSE_CATEGORY",
                    "Invalid expense category.");
        }
        return c;
    }

    public ExpenseDto toDto(Expense e) {
        return new ExpenseDto(
                e.getId(),
                e.getExpenseDate(),
                e.getCategory(),
                e.getDescription(),
                e.getAmount(),
                e.getPaymentMethod(),
                e.getNotes()
        );
    }
}
