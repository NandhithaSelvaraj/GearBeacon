# GearBeacon AI/ML Service Integration Contracts

The Node.js backend integrates with the Python AI/ML microservice strictly over HTTP REST APIs using environment variables:

```env
AI_ML_BASE_URL=http://localhost:8000
AI_ML_API_KEY=shared_internal_secret
AI_ML_TIMEOUT_MS=8000
```

> **Strict Integrity Rule:** The backend **never fabricates, mocks, or invents AI/ML responses**.
> - If `AI_ML_BASE_URL` is unset, dedicated AI endpoints return `503 Service Unavailable` with error code `AI_SERVICE_NOT_CONFIGURED`.
> - If the AI/ML service is unreachable or times out, endpoints return `503 AI_SERVICE_UNREACHABLE` / `AI_SERVICE_TIMEOUT`.
> - If the AI/ML service returns a non-2xx or invalid response, endpoints return `502 AI_SERVICE_ERROR` / `AI_SERVICE_INVALID_RESPONSE`.
> - For workshop matching (`useAiRerank: true`), if the AI/ML hook is unavailable, the backend transparently falls back to its deterministic rule-based scoring and explicitly returns `rankingSource: "rule_based_backend"`, `aiRankingApplied: false`, and `aiRankingReason`.

---

## 1. Workshop Capacity Prediction

- **Called by Backend Route:** `GET /api/v1/workshop-admin/capacity/ai-predictions`
- **Upstream Contract:** `POST {AI_ML_BASE_URL}/api/v1/predict/capacity`
- **Headers:** `Content-Type: application/json`, `X-API-Key: <AI_ML_API_KEY>`

**Request Body:**
```json
{
  "workshopId": "6766...",
  "vehicleCategory": "car",
  "horizonDays": 7,
  "historicalUsage": [
    { "date": "2026-12-20", "vehicleCategory": "car", "totalCapacity": 6, "bookedCount": 5 }
  ]
}
```

**Expected Response (200 JSON):**
```json
{
  "modelVersion": "capacity-v1.0",
  "predictions": [
    { "date": "2026-12-22", "predictedBookings": 5, "recommendedCapacity": 7, "confidence": 0.84 }
  ]
}
```

---

## 2. Customer Support Chatbot

- **Called by Backend Route:** `POST /api/v1/customer/chatbot/query`
- **Upstream Contract:** `POST {AI_ML_BASE_URL}/api/v1/chatbot/query`

**Request Body:**
```json
{
  "customerId": "6766...",
  "sessionId": "optional-session-id",
  "message": "When is my next car service due?",
  "context": {}
}
```

**Expected Response (200 JSON):**
```json
{
  "reply": "...",
  "intent": "service_schedule",
  "confidence": 0.91,
  "suggestedActions": []
}
```

---

## 3. Vehicle Resale Valuation Estimate

- **Called by Backend Route:** `POST /api/v1/customer/resale-requests/:id/ai-estimate`
- **Upstream Contract:** `POST {AI_ML_BASE_URL}/api/v1/resale/estimate`

**Request Body:**
```json
{
  "vehicle": {
    "category": "car",
    "make": "Hyundai",
    "model": "Creta",
    "variant": "SX",
    "year": 2023,
    "fuelType": "petrol",
    "transmission": "automatic"
  },
  "currentOdometerKm": 18500,
  "ownersCount": 1,
  "conditionSelfReport": "good",
  "accidentHistory": false,
  "serviceHistoryCount": 3,
  "inspectionReport": null
}
```

**Expected Response (200 JSON):**
```json
{
  "min": 1150000,
  "max": 1280000,
  "currency": "INR",
  "modelVersion": "resale-v1.0",
  "confidence": 0.82
}
```

When `min` and `max` are numeric, the backend persists them on `ResaleRequest.aiEstimatedValueRange` along with `source` and `evaluatedAt`.

---

## 4. Optional Workshop Matching Re-Ranking

- **Called internally by:** `matching.service.js` when `useAiRerank: true`
- **Upstream Contract:** `POST {AI_ML_BASE_URL}/api/v1/matching/rank`

**Request Body:**
```json
{
  "vehicleCategory": "car",
  "preferredDate": "2026-12-22",
  "servicePreference": "walk_in",
  "candidates": [
    {
      "workshopId": "6766...",
      "totalScore": 84.5,
      "scoreBreakdown": { "distance": 90, "price": 80, "rating": 88, "availability": 75, "compatibility": 90 },
      "distanceKm": 3.4,
      "estimatedTotalPrice": 3499,
      "availableSlotsCount": 3
    }
  ]
}
```

**Expected Response (200 JSON):**
```json
{
  "rankedWorkshopIds": ["6766...", "6767..."],
  "modelVersion": "ranker-v1.0"
}
```
