# SafarAI V1

Monorepo for SafarAI flight comparison MVP.

## Stack
- Frontend: React + Vite + TypeScript + Tailwind + TanStack Query
- Backend: Java 17 + Spring Boot + JPA + PostgreSQL
- DB: PostgreSQL (Docker Compose)

## Quick Start

### 1) Start PostgreSQL
```bash
docker compose up -d db
```

### 2) Run backend
```bash
cd backend
mvn spring-boot:run
```
Backend runs on `http://localhost:8080`.

### 3) Run frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## API Endpoints
- `GET /api/v1/airports?query=del`
- `GET /api/v1/airlines`
- `GET /api/v1/flights/search?from=DEL&to=BOM&date=2026-03-01&page=0&size=100`
- `GET /api/v1/deals/{flightId}/options`
- `POST /api/v1/deals/click`

## Notes
- V1 is DB-driven only (no external flight APIs).
- Booking/payment is off-platform via redirect URL.

# SafarAI
Har Safar Ho Smart
