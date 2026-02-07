# SafarAI V1 Architecture

## Modules
- `frontend`: search UX, client filtering, redirect + click tracking
- `backend`: airports/airlines/flights APIs, search logic, validation, click logs
- `db`: PostgreSQL tables + indexes + seed data via SQL init scripts

## Upgrade path (V2)
- Replace DB search implementation with external provider adapter (Skyscanner/etc.)
- Add Redis cache in backend service layer
- Keep frontend API contract stable
