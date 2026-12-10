# PRASHANT ROSE SUPPLIERS — Business Management System

Complete full-stack, owner-only business management application built for **Prashant Rose Suppliers** (Owner: **Prashant Udagire**) in English.

## Technology Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** Java 21, Spring Boot 3.4, Spring Data JPA, Hibernate, Spring Security, JWT (HttpOnly Cookie), Flyway
- **Database:** PostgreSQL 16 (`BigDecimal` financial precision, `Asia/Kolkata` timezone)
- **Exports:** OpenPDF (Invoices, Shop Ledgers, Financial Reports), Apache POI (`.xlsx` Excel Reports)
- **Deployment:** Docker, Docker Compose, Nginx, Vercel (Frontend) + Render (Backend & PostgreSQL)

---

## Owner-Only Authentication (Mobile Number + Password)

Public registration is completely disabled. Only the single authorized owner mobile number configured via `OWNER_MOBILE_NUMBER` (default `+919067758245`) can sign in.

- **Password Hashing:** `OWNER_PASSWORD` is read from backend environment variables on startup and stored as a **BCrypt** hash in `owner_users.password_hash`. Plain-text passwords are never stored or logged.
- **Updating Password:** Updating `OWNER_PASSWORD` in your environment variables and restarting the backend safely updates `owner_users.password_hash` without affecting any existing business data.
- **Session & Security:** Successful login (`POST /api/auth/login`) sets the `PRS_AUTH_TOKEN` HttpOnly JWT cookie. Logout (`POST /api/auth/logout`) revokes the JWT `jti` in `revoked_tokens` and clears the cookie.
- **Brute-Force Protection:** Enforces per-IP login rate limiting and temporary account lockout after repeated invalid password attempts.

---

## Cloud Deployment (Docker Compose)

1. Copy `.env.example` to `.env` and set strong values for `POSTGRES_PASSWORD`, `OWNER_PASSWORD`, `JWT_SECRET` (64+ chars), `CORS_ALLOWED_ORIGINS`, and `COOKIE_SECURE`.
2. Start PostgreSQL, Backend, and Frontend:
   ```bash
   docker compose up -d --build
   ```
3. Place a reverse proxy / TLS terminator in front of port `80` so all traffic uses HTTPS with `COOKIE_SECURE=true`.

## Local Development

### Backend
```bash
cd backend
OWNER_PASSWORD="your-local-dev-password" mvn spring-boot:run -Dspring-boot.run.profiles=dev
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
