package com.prashantrose;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.prashantrose.service.SmsGatewayService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class RoseBusinessIntegrationTest {

    @TestConfiguration
    static class TestSmsConfig {
        static final AtomicReference<String> LAST_OTP = new AtomicReference<>();

        @Bean
        @Primary
        SmsGatewayService testSmsGatewayService() {
            return new SmsGatewayService() {
                @Override
                public boolean isConfigured() {
                    return true;
                }

                @Override
                public String getProviderName() {
                    return "TEST_MOCK";
                }

                @Override
                public void sendOtp(String mobileNumber, String otp, int expiryMinutes) {
                    LAST_OTP.set(otp);
                }
            };
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @BeforeEach
    void clearOtp() {
        TestSmsConfig.LAST_OTP.set(null);
    }

    @Test
    @Order(1)
    void rejectsUnauthorizedMobileAndUnauthenticatedApiAccess() throws Exception {
        // Unauthenticated API access must return 401
        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isUnauthorized());

        // Non-owner mobile number must be rejected with 403
        mockMvc.perform(post("/api/auth/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"+919999999999\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED_MOBILE"));
    }

    @Test
    @Order(2)
    @DirtiesContext
    void fullOwnerOtpLoginAndEndToEndBusinessWorkflow() throws Exception {
        // 1. Request OTP for registered owner mobile number
        mockMvc.perform(post("/api/auth/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"+91 90677 58245\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expiresInSeconds").value(300));

        String otp = TestSmsConfig.LAST_OTP.get();
        assertThat(otp).matches("^[0-9]{6}$");

        // 2. Verify OTP and obtain HttpOnly auth cookie
        MvcResult loginResult = mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"9067758245\",\"otp\":\"" + otp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ownerName").value("Prashant Udagire"))
                .andReturn();

        Cookie authCookie = loginResult.getResponse().getCookie("PRS_AUTH_TOKEN");
        assertThat(authCookie).isNotNull();
        assertThat(authCookie.isHttpOnly()).isTrue();

        // 3. Reusing the same OTP must fail (single-use)
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"+919067758245\",\"otp\":\"" + otp + "\"}"))
                .andExpect(status().isUnauthorized());

        // 4. Create a Shop
        MvcResult shopRes = mockMvc.perform(post("/api/shops")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shopName": "Ambika Florist",
                                  "ownerName": "Ramesh Patil",
                                  "mobileNumber": "+91 98220 11223",
                                  "address": "Market Yard, Pune"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shopName").value("Ambika Florist"))
                .andReturn();

        long shopId = objectMapper.readTree(shopRes.getResponse().getContentAsString()).get("id").asLong();

        // 5. Record a Multi-Item Sale (5000 total, 3000 paid -> 2000 remaining)
        MvcResult saleRes = mockMvc.perform(post("/api/sales")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shopId": %d,
                                  "items": [
                                    {"productId": 1, "productName": "Red Rose (Dutch)", "quantity": 25, "unit": "BUNDLES", "ratePerUnit": 160.00},
                                    {"productId": 2, "productName": "Pink Rose", "quantity": 10, "unit": "BUNDLES", "ratePerUnit": 100.00}
                                  ],
                                  "discount": 0.00,
                                  "paymentReceived": 3000.00,
                                  "paymentMethod": "UPI",
                                  "notes": "Morning delivery"
                                }
                                """.formatted(shopId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.finalAmount").value(5000.00))
                .andExpect(jsonPath("$.remainingBalance").value(2000.00))
                .andExpect(jsonPath("$.paymentStatus").value("PARTIAL"))
                .andReturn();

        JsonNode saleJson = objectMapper.readTree(saleRes.getResponse().getContentAsString());
        long invoiceId = saleJson.get("invoiceId").asLong();

        // 6. Download Invoice PDF
        byte[] pdfBytes = mockMvc.perform(get("/api/invoices/" + invoiceId + "/pdf").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(pdfBytes.length).isGreaterThan(500);

        // 7. Record subsequent Payment of 2000 -> Invoice becomes PAID
        mockMvc.perform(post("/api/payments")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shopId": %d,
                                  "invoiceId": %d,
                                  "amount": 2000.00,
                                  "paymentMethod": "CASH",
                                  "notes": "Cleared remaining balance"
                                }
                                """.formatted(shopId, invoiceId)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/invoices/" + invoiceId).cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("PAID"))
                .andExpect(jsonPath("$.remainingBalance").value(0.00));

        // 8. Medicine catalog + purchase + usage, plus separate Expense -> verify no double counting
        MvcResult medRes = mockMvc.perform(post("/api/medicines")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Bavistin Fungicide\",\"category\":\"FUNGICIDE\",\"unit\":\"KG\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long medId = objectMapper.readTree(medRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/medicines/purchases")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"medicineId": %d, "quantity": 2, "rate": 450.00, "supplierName": "Agro Center", "paymentMethod": "CASH"}
                                """.formatted(medId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAmount").value(900.00));

        mockMvc.perform(post("/api/medicines/usage")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"medicineId": %d, "usedQuantity": 0.5, "notes": "Block A spray"}
                                """.formatted(medId)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/expenses")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"category": "LABOUR", "description": "Morning harvest workers", "amount": 600.00, "paymentMethod": "CASH"}
                                """))
                .andExpect(status().isOk());

        // 9. Verify Profit & Loss: Sales = 5000, Expenses = 900 + 600 = 1500, Net Profit = 3500
        mockMvc.perform(get("/api/reports/profit-loss").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalSales").value(5000.00))
                .andExpect(jsonPath("$.totalPaymentsReceived").value(5000.00))
                .andExpect(jsonPath("$.outstandingReceivables").value(0.00))
                .andExpect(jsonPath("$.medicineAndFertilizerExpenses").value(900.00))
                .andExpect(jsonPath("$.totalOtherExpenses").value(600.00))
                .andExpect(jsonPath("$.totalExpenses").value(1500.00))
                .andExpect(jsonPath("$.netProfitOrLoss").value(3500.00));

        // 10. Verify Excel and PDF Report exports
        byte[] xlsxBytes = mockMvc.perform(get("/api/reports/export/excel").cookie(authCookie))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(xlsxBytes.length).isGreaterThan(500);

        byte[] reportPdf = mockMvc.perform(get("/api/reports/export/pdf").cookie(authCookie))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(reportPdf.length).isGreaterThan(500);

        // 11. Sale Editing & Shop Ledger PDF Export
        long saleId = saleJson.get("id").asLong();
        mockMvc.perform(put("/api/sales/" + saleId)
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "shopId": %d,
                                  "items": [
                                    {"productId": 1, "productName": "Red Rose (Dutch)", "quantity": 30, "unit": "BUNDLES", "ratePerUnit": 160.00}
                                  ],
                                  "discount": 0.00,
                                  "paymentReceived": 3000.00,
                                  "paymentMethod": "UPI",
                                  "notes": "Updated bundle count"
                                }
                                """.formatted(shopId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.finalAmount").value(4800.00));

        // 5000 total paid (3000 initial + 2000 subsequent) - 4800 sale = -200.00 closing balance
        mockMvc.perform(get("/api/shops/" + shopId + "/ledger").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.closingBalance").value(-200.00));

        byte[] ledgerPdf = mockMvc.perform(get("/api/shops/" + shopId + "/ledger/pdf").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(ledgerPdf.length).isGreaterThan(500);

        // 12. Settings & Backup export
        mockMvc.perform(get("/api/settings").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessName").value("PRASHANT ROSE SUPPLIERS"));

        mockMvc.perform(get("/api/backup/export").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.application").value("PRASHANT ROSE SUPPLIERS"));

        // 13. Logout revokes JWT token
        mockMvc.perform(post("/api/auth/logout").cookie(authCookie))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/dashboard").cookie(authCookie))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @Order(3)
    @DirtiesContext
    void enforcesOtpCooldownAndLockoutOnWrongAttempts() throws Exception {
        // Request first OTP
        mockMvc.perform(post("/api/auth/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"+919067758245\"}"))
                .andExpect(status().isOk());

        // Immediate resend blocked by 60s cooldown
        mockMvc.perform(post("/api/auth/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"+919067758245\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("OTP_COOLDOWN"));

        // 3 wrong OTP attempts lock the owner account (maxVerifyAttempts=3 in test config)
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/auth/verify-otp")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"mobileNumber\":\"+919067758245\",\"otp\":\"000000\"}"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_OTP"));
        }

        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobileNumber\":\"+919067758245\",\"otp\":\"000000\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));
    }
}
