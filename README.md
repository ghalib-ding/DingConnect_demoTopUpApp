# DingConnect

DingConnect is a full-stack demo for global mobile top-ups. The backend is a .NET 9 minimal API that wraps the DingConnect API, and the frontend is a React + Vite experience that drives lookup, product selection, and transfer confirmation.

Features
- OAuth token handling for DingConnect
- Account lookup with operator detection and multi-match flow
- Product catalog lookup and localized descriptions
- Top-up confirmation flow
- Frontend UI with Vite proxy to the API

Project layout
- backend/DingConnect.Api: .NET 9 API service
- frontend: React + Vite UI

Requirements
- .NET SDK 9
- Node.js 20+ (npm)

Configuration
Set DingConnect credentials in `backend/DingConnect.Api/appsettings.json` or via environment variables:
- `DingConnect__BaseUrl`
- `DingConnect__TokenUrl`
- `DingConnect__GrantType`
- `DingConnect__ClientId`
- `DingConnect__ClientSecret`
- `DingConnect__TokenAuthorization` (optional)

Note: treat credentials as secrets and prefer user secrets or environment variables in local/dev environments.

Run the backend
```bash
cd backend/DingConnect.Api
dotnet run
```

The API listens on `http://localhost:5216` (see `backend/DingConnect.Api/Properties/launchSettings.json`). In Development, OpenAPI is available at `http://localhost:5216/openapi/v1.json`.

Run the frontend
```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` to the backend (see `frontend/vite.config.js`).

API endpoints
- `POST /api/login` - fetches an access token to validate credentials
- `GET /api/countries` - returns filtered supported countries (with fallback list)
- `POST /api/lookup` - detects operator and returns products
- `POST /api/lookup/select` - selects a specific operator when multiple matches exist
- `POST /api/topup/confirm` - submits a top-up request

Example requests
```bash
curl -X POST http://localhost:5216/api/login -H "Content-Type: application/json" -d "{}"

curl -X POST http://localhost:5216/api/lookup \
  -H "Content-Type: application/json" \
  -d '{"accountNumber":"+8801700000000","languageCode":"en"}'

curl -X POST http://localhost:5216/api/topup/confirm \
  -H "Content-Type: application/json" \
  -d '{"accountNumber":"+8801700000000","skuCode":"BD-DATA-1GB","sendValue":120}'
```