# SaathSure REST API & Authentication Specification

Base URL: `http://localhost:5000`

---

## 🔐 Authentication Endpoints (`/api/auth`)

All public authentication endpoints are protected by `authRateLimiter` (20 requests per 15 minutes window) and Zod input validation.

### 1. Register User
- **POST** `/api/auth/register`
- **Body**: `{ "name", "email", "password", "phone", "medicalId", "batteryThreshold", "duressPin" }`
- **Security**: 
  - `password` is hashed using `bcrypt` (12 salt rounds).
  - `duressPin` is securely hashed with `bcrypt` (10 rounds).

### 2. Login User
- **POST** `/api/auth/login`
- **Body**: `{ "email", "password" }`
- **Security & User Enumeration Protection**:
  - Generic message: `"Invalid email or password"` (HTTP 401) with constant-time dummy comparisons.
  - Returns short-lived access token (15m) + rotating refresh token (7 days).

### 3. Refresh Access Token (Token Rotation)
- **POST** `/api/auth/refresh`
- **Body**: `{ "refreshToken" }`
- **Security**: Revokes old refresh token and generates fresh access + rotating refresh pair.

### 4. Logout User
- **POST** `/api/auth/logout`
- **Body**: `{ "refreshToken" }`
- Sets `revoked: true` on the hashed token.

---

## 👥 Emergency Contacts Endpoints (`/api/contacts`)
Protected by `authMiddleware` (attaches `req.userId` and strictly scopes all operations).

### 1. List Contacts
- **GET** `/api/contacts`
- Returns contacts ordered by priority tier.

### 2. Reorder Contacts (Drag & Drop Persistence)
- **PATCH** `/api/contacts/reorder`
- **Body**:
  ```json
  {
    "orderedIds": ["c-2", "c-1", "c-3", "c-4"]
  }
  ```
- **Response**: `{ "success": true, "message": "Contact order updated successfully", "orderedIds": [...] }`

### 3. Add Contact
- **POST** `/api/contacts`
- **Body**: `{ "name", "phone", "priorityTier", "relation" }`

### 4. Update Contact
- **PUT** `/api/contacts/:id`
- **Body**: `{ "name", "phone", "priorityTier", "relation" }`

### 5. Delete Contact
- **DELETE** `/api/contacts/:id`
- Scoped to ensure only the owner can delete the row.

---

## 🚨 Emergency & SOS Endpoints (`/api/v1/emergency`)
- **POST** `/api/v1/emergency/sos` — Trigger distress alert with GPS coordinates.
- **GET** `/api/v1/emergency/status` — Current active SOS state.
- **POST** `/api/v1/emergency/resolve` — Mark user safe.
