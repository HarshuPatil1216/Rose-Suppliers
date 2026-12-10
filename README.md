# PRASHANT ROSE SUPPLIERS — Business Management System

Complete full-stack, owner-only business management application built for **Prashant Rose Suppliers** (Owner: **Prashant Udagire**) in English.

## Technology Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** Java 21, Spring Boot 3.4, Spring Data JPA, Hibernate, Spring Security, JWT (HttpOnly Cookie), Flyway
- **Database:** PostgreSQL 16 (`BigDecimal` financial precision, `Asia/Kolkata` timezone)
- **Exports:** OpenPDF (Invoices, Shop Ledgers, Financial Reports), Apache POI (`.xlsx` Excel Reports)
- **Deployment:** Docker, Docker Compose, Nginx

---

## Owner-Only OTP Security & SMS Gateway Setup

Public registration is completely disabled. Only the single owner mobile number configured via `OWNER_MOBILE_NUMBER` (default `+919067758245`) can request and verify an OTP.

- OTPs are 6-digit codes generated with `SecureRandom`, BCrypt-hashed in `otp_verification_logs`, valid for **5 minutes**, **single-use**, with a **60-second resend cooldown**, hourly rate limiting, and **temporary account lockout** after repeated failed verification attempts.
- **SMS Provider Required for Live OTP Delivery:**
  Set `SMS_PROVIDER` to `MSG91` or `TWILIO` in `.env`:
  - **MSG91:** `SMS_PROVIDER=MSG91`, `MSG91_AUTH_KEY=...`, `MSG91_TEMPLATE_ID=...`, `MSG91_SENDER_ID=PRROSE`
  - **Twilio:** `SMS_PROVIDER=TWILIO`, `TWILIO_ACCOUNT_SID=...`, `TWILIO_AUTH_TOKEN=...`, `TWILIO_FROM_NUMBER=+1...`
  - When `SMS_PROVIDER=NONE` (or credentials are missing), the login screen honestly displays **SMS Gateway Setup Pending** and does not hardcode or print any fake OTP.

---

## Cloud Deployment (Docker Compose)

1. Copy `.env.example` to `.env` and set strong values for `POSTGRES_PASSWORD`, `JWT_SECRET` (64+ chars), `CORS_ALLOWED_ORIGINS`, `COOKIE_SECURE` (`true` behind HTTPS, `false` for plain HTTP testing), and your SMS provider credentials.
2. Start PostgreSQL, Backend, and Frontend:
   ```bash
   docker compose up -d --build
   ```
3. Place a reverse proxy / TLS terminator (Caddy, Nginx with Certbot, or Cloud Load Balancer) in front of port `80` so all traffic uses HTTPS with `COOKIE_SECURE=true`.

## Local Development

### Backend
```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Database Backup
- **From the UI:** Go to **Settings & Backup** -> **Download Database Backup**.
- **PostgreSQL `pg_dump` (Recommended for automated cloud cron backups):**
  ```bash
  docker exec prs-postgres pg_dump -U rose_admin prashant_rose_suppliers > backup-$(date +%F).sql
  ```
