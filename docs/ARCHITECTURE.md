# SaathSure Architecture & Setup Documentation

SaathSure is an end-to-end Women's Safety & Emergency Detection Progressive Web Application (PWA).

## 1. Monorepo Structure

```
├── frontend/             # Next.js (App Router) + Tailwind CSS + PWA
│   ├── src/app/          # Next.js App Router (Dashboard, SOS, Safety Tools, etc.)
│   ├── public/           # Static assets, icons, manifest.json, sw.js
│   ├── tailwind.config.ts # Safety-brand color theme
│   └── package.json
├── backend/              # Node.js + Express REST API
│   ├── src/
│   │   ├── controllers/  # Route handlers
│   │   ├── routes/       # API endpoints (/api/v1/...)
│   │   ├── middleware/   # Auth, error handling, rate limiting
│   │   ├── prisma.ts     # Prisma client instance
│   │   └── server.ts     # Express server entry point
│   ├── prisma/
│   │   └── schema.prisma # PostgreSQL Prisma schema with User & Safety models
│   └── package.json
├── docs/                 # System architecture, schemas, and design docs
│   ├── ARCHITECTURE.md
│   └── API_SPEC.md
├── package.json          # Root workspace configuration
└── README.md
```

## 2. Brand Theme & Palette
- **Primary Purple**: `#5B2A86` (brand identity, actions, headers)
- **Accent Pink**: `#B15CBE` (highlights, SOS accents, badges)
- **Background Lavender**: `#F3EAFB` (soft UI background, gentle on eyes)
- **Dark Text**: `#2B2140` (high readability, accessible contrast)
- **Emergency Crimson**: `#E63946` / `#D90429` (high-alert SOS status)

## 3. Quick Start

### Installation
```bash
# Install all dependencies across workspaces
npm install
```

### Environment Setup
1. Copy `frontend/.env.example` to `frontend/.env.local`
2. Copy `backend/.env.example` to `backend/.env`
3. Generate Prisma client:
```bash
cd backend
npx prisma generate
```

### Running Both Servers
```bash
# From workspace root
npm run dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`
