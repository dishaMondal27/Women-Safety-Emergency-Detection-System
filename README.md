# SaathSure - Women's Safety & Emergency Detection System

> **Always with you, for a safer tomorrow.**  
> A full-stack Progressive Web Application (PWA) with real-time emergency detection, SOS broadcasting, live GPS sharing, and safety circles. Built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, and **Prisma ORM**.

---

## 🎨 Brand Design & Palette
Designed specifically for high-trust emergency communication and elegance:
- **Primary Purple (`#5B2A86`)**: Primary actions, identity, navigation headers
- **Accent Pink (`#B15CBE`)**: Highlights, secondary actions, safety tool badges
- **Background Lavender (`#F3EAFB`)**: Calming, soft background
- **Dark Text (`#2B2140`)**: High-contrast, readable typography
- **Emergency Crimson (`#E63946`)**: SOS alert state and pulse rings

---

## 🏗️ Project Architecture

A single unified Next.js App Router project at the repository root:

```
├── prisma/
│   └── schema.prisma         # PostgreSQL schema (User, EmergencyContact, SosIncident, ShareLink, LocationPing)
├── public/
│   ├── manifest.json         # Web App Manifest (PWA installable)
│   ├── sw.js                 # Service Worker for offline fallback
│   └── icons/                # Safety app icons
├── src/
│   ├── app/
│   │   ├── api/              # Unified Next.js Route Handlers (runtime = 'nodejs')
│   │   │   ├── auth/         # Register, Login, Refresh rotation, Logout
│   │   │   ├── contacts/     # Contacts CRUD & drag-drop reordering
│   │   │   ├── sos/          # 3s hold trigger, 5s grace confirmation, cancel
│   │   │   ├── location/     # Share link generator, telemetry update
│   │   │   └── v1/           # /users/me, /users/contacts, /emergency/sos, /emergency/status, /emergency/resolve
│   │   ├── health/           # Health check (/health)
│   │   ├── share/[token]/    # Public live location link viewer
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx          # Main mobile-first safety interface
│   ├── components/           # UI screens & components (SosConfirmationModal, AuthScreen, Onboarding, etc.)
│   ├── hooks/                # Custom React hooks (useHoldToConfirm, etc.)
│   └── lib/                  # Shared helpers, Prisma client singleton, JWT, Zod schemas, auth (requireUser)
├── next.config.js            # Next.js configuration
├── tailwind.config.ts        # Tailwind theme colors and keyframes
├── postcss.config.js
├── tsconfig.json
├── package.json
└── vercel.json
```

---

## 🚀 Getting Started

### 1. Installation
Install all dependencies from the root:
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` or `.env.local`:
```bash
cp .env.example .env
```

### 3. Generate Prisma ORM Client
```bash
npm run prisma:generate
```

### 4. Running the Development Server
Run the UI and API together with a single command:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application.

---

## 🛡️ Key Features Implemented
- **Single Next.js Stack**: UI and API routes run seamlessly under one server and build artifact.
- **Installable PWA**: Configured with `manifest.json` and `sw.js` for standalone installation on mobile devices.
- **Interactive SOS Button**: 3-second continuous hold with visual feedback, GPS tracking, and a 5-second grace window modal before broadcasting distress alerts.
- **Emergency Safety Circle**: Add, edit, remove, and drag-and-drop reorder emergency contacts with persistent priority tiers.
- **Secure Authentication**: Bcrypt password & duress PIN hashing, JWT access token + rotating refresh tokens, and rate limiting protections.
- **Privacy, Consent & Compliance (DPDPA 2023)**: Granular permission controls, 18+ age verification, first-run emergency service disclaimers, machine-readable JSON data export, hard account deletion, and evidence access audit logs.

---

## 📋 Compliance & Regulatory Deployment Checklist

### 1. SMS Sender Registration for India (DLT) & Twilio Compliance
Under Telecom Regulatory Authority of India (TRAI) TCCCPR regulations, all SMS broadcast gateways (including Twilio India SMS) require strict Distributed Ledger Technology (DLT) registration before sending emergency SMS:

- [ ] **Principal Entity (PE) Registration**:
  - Register SaathSure organization on an authorized telecom operator DLT portal (e.g., Jio DLT, Airtel DLT, Vodafone Idea DLT, or BSNL DLT).
  - Obtain unique **Principal Entity ID (PE ID)**.
- [ ] **Header / Sender ID Registration**:
  - Register a dedicated 6-character Alpha Header (e.g., `STHSUR` or `SAATHS`) categorized under **Transactional / Service-Implicit**.
  - Obtain **Header ID / Sender ID**.
- [ ] **Content Template Registration**:
  - Register every dynamic SMS template with exact variable placeholders `{#var#}`.
  - Template 1 (SOS Alert):
    ```text
    EMERGENCY: {#var#} has triggered an SOS alert via SaathSure. Live location: {#var#}. Call 112 if immediate danger.
    ```
  - Template 2 (Safety Check-In Missed):
    ```text
    ALERT: {#var#} missed their safety check-in on SaathSure. Last known location: {#var#}. Please reach out immediately.
    ```
  - Obtain registered **Content Template IDs (CTID)** for each message template.
- [ ] **Twilio Sender & DLT Association**:
  - Bind `PE ID` and `Template ID` into Twilio API requests (`X-Twilio-Header-PE-ID` / Twilio Regulatory Console parameters).
  - Verify compliance with Twilio A2P 10DLC / India TRAI throughput limits.

---

### 2. Google Play Prominent Disclosure & Data Safety Checklist
For Android deployment (Capacitor / native Android wrappers), adhere strictly to Google Play User Data & Device Permissions policies:

- [ ] **Prominent In-App Disclosure (Before Permission Request)**:
  - In-app disclosure dialog must appear *prior* to system permission prompt for `ACCESS_BACKGROUND_LOCATION`, `RECORD_AUDIO`, and foreground services.
  - Must explicitly state:
    > "SaathSure collects location data in the background only when Protection Mode or an active safety trip is enabled, to allow emergency contacts to locate you during distress even when the app is closed or locked."
  - Disclosure must feature an affirmative user action (e.g., "Allow in Settings" button) and not be hidden in a Terms document alone.
- [ ] **Background Location Access (`ACCESS_BACKGROUND_LOCATION`)**:
  - Submit the Google Play Background Location Declaration Form with a video demonstration showing user-initiated Protection Mode activation, lock screen tracking, and battery optimization waiver.
- [ ] **Microphone Permission (`RECORD_AUDIO`)**:
  - Declare strict purpose in Data Safety Form: **App functionality > Safety and emergency audio evidence capture**.
  - Audio must record only during confirmed SOS events in 10-second chunks, encrypted in transit and at rest.
- [ ] **Foreground Service Declarations (Android 14 / Target SDK 34+)**:
  - Declare `FOREGROUND_SERVICE_LOCATION` with user-facing ongoing notification showing active GPS status.
  - Declare `FOREGROUND_SERVICE_MICROPHONE` with persistent microphone indicator.
- [ ] **Google Play Data Safety Form Questionnaire**:
  - **Data Collected**: Approximate & Precise Location, Audio recordings (SOS only), User Contact details (Safety Circle), Health & Medical info (optional Blood Type/Allergies).
  - **Data Sharing**: Shared only with contacts explicitly designated by the user. Zero third-party ad sharing or tracking.
  - **Security Practices**: Data encrypted in transit (TLS 1.3) and encrypted at rest (AES-256). User can request immediate hard account deletion and data export.

---

### 3. Privacy Policy & Legal Hosting
- [ ] Host the live, publicly accessible Privacy Policy at `https://saathsure.app/privacy` (no login wall required).
- [ ] Include clear provisions under India's **Digital Personal Data Protection Act (DPDPA), 2023**:
  - Data fiduciary identity & Data Protection Officer (DPO) contact email (`dpo@saathsure.app`).
  - Plain-language explanation of data collected, purpose specification, and user rights (Access, Correction, Erasure, Grievance Redressal).
  - Legal disclaimer that SaathSure is not affiliated with state police or emergency response services (dial 112 in danger).
- [ ] Have the draft `/privacy` and `/terms` documents reviewed and signed off by qualified legal counsel prior to commercial launch.

---

## 🧪 Manual Reliability Testing Checklist

Perform these field validations prior to app deployment to ensure zero silent failure in hostile or degraded conditions:

### 1. Server Down Scenario
- [ ] Shut down the API backend / disconnect network.
- [ ] Trigger an emergency SOS by holding the SOS button for 3 seconds.
- [ ] Verify the offline emergency modal displays:
  - *"Offline SOS Queued"* status indicator appears.
  - The offline SMS fallback button opens the native SMS messenger pre-filled with emergency contacts and last known coordinates.
- [ ] Restore backend connectivity; verify queued alerts are automatically flushed without message loss.

### 2. No Signal / Airplane Mode
- [ ] Enable Airplane Mode on the physical mobile device.
- [ ] Trigger SOS or miss a Safety Check-In dueAt deadline.
- [ ] Verify local alerts:
  - Offline local notification fires locally on device with sound and haptic vibration (`DOCUMENTED_HAPTIC_PATTERNS.sosSent`).
  - Alert is stored in `saathsure_offline_sos_queue` inside Keystore/Keychain.
- [ ] Disable Airplane Mode; confirm alert successfully dispatches via POST `/api/sos/trigger` within 5 seconds.

### 3. Low Battery Threshold (<15%)
- [ ] Set device battery level to 12% (or simulate via DevTools battery emulation).
- [ ] Confirm low-battery alert is dispatched to Tier-1 contacts with last known coordinates.
- [ ] Verify cost-control cap prevents duplicate battery notifications (>2 per day per user) while ensuring real SOS triggers remain uninhibited.

### 4. Phone Screen Locked & Sleeping
- [ ] Enable Protection Mode from the Home screen or start an active Safety Trip.
- [ ] Lock the phone screen and leave device idle for 5 minutes.
- [ ] Confirm `FOREGROUND_SERVICE_LOCATION` keeps GPS active with an ongoing lock-screen status notification.
- [ ] Trigger fall detection or location jump; verify 30-second alarm rings at full volume and wakes the lock screen.

### 5. Protection Mode Killed by OS (Aggressive OEM Battery Optimization)
- [ ] Force-stop the app process from Android Settings or via ADB:
  ```bash
  adb shell am force-stop com.saathsure.app
  ```
- [ ] Verify the Battery Optimization Modal guidance instructs the user to disable OEM battery savers (MIUI, Samsung OneUI, OxygenOS).
- [ ] Reopen the app; confirm Protection Mode state automatically detects unexpected termination and prompts user to resume safety session.

---

## 🚀 Production Deployment & Release Engineering

### 1. Vercel Deployment & Auto-Deploy Setup
1. **GitHub Connection**:
   - Push repository to GitHub. Connect repository to Vercel.
   - Configure **Auto-deploy** on push to `main` branch.
2. **Build Settings**:
   - Framework Preset: `Next.js`
   - Build Command: `prisma generate && prisma migrate deploy && next build`
   - Output Directory: `.next`
3. **Cron Job Schedule**:
   - `vercel.json` automatically registers cron `/api/cron/tick` running every 5 minutes (`*/5 * * * *`) for failed alert sweeps, missed check-in escalations, and retry queue dispatch.

### 2. Production Environment Variables (Set in Vercel Dashboard, NEVER in Git)
Configure each environment variable in **Vercel Project Settings > Environment Variables**:

| Variable Key | Description & Target Service |
| :--- | :--- |
| `DATABASE_URL` | Pooled connection string from Neon / Supabase (e.g. `postgresql://user:pass@ep-xyz-pooler.aws.neon.tech/saathsure?pgbouncer=true`) |
| `DIRECT_URL` | Direct unpooled connection string for Prisma migrations (`prisma migrate deploy`) |
| `JWT_SECRET` | 64-character cryptographically random secret for signing short-lived access tokens |
| `JWT_REFRESH_SECRET`| 64-character secret for rotating refresh tokens |
| `CRON_SECRET` | Bearer secret for Vercel cron invocation (`Authorization: Bearer <CRON_SECRET>`) |
| `ADMIN_SECRET` | High-entropy secret for `/admin` owner portal access |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint for distributed rate-limiting & heatmap geohash counting |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST authorization token |
| `QSTASH_URL` | Upstash QStash REST endpoint for resilient asynchronous task dispatch |
| `QSTASH_TOKEN` | Upstash QStash authorization token |
| `QSTASH_CURRENT_SIGNING_KEY` | QStash webhook verification signature key |
| `QSTASH_NEXT_SIGNING_KEY` | QStash next key rotation signature |
| `TWILIO_ACCOUNT_SID` | Production Twilio live account SID |
| `TWILIO_AUTH_TOKEN` | Production Twilio live auth token |
| `TWILIO_PHONE_NUMBER` | Approved E.164 emergency caller ID number |
| `OWNER_PHONE_NUMBER` | Owner phone number to receive escalated automated phone calls when health checks fail |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Web Push VAPID public key for browser push subscriptions |
| `VAPID_PRIVATE_KEY` | Web Push VAPID private key |
| `VAPID_SUBJECT` | Contact mailto address for push service identification (e.g. `mailto:ops@saathsure.org`) |
| `FCM_SERVER_KEY` | Firebase Cloud Messaging server key / credentials for push notifications |
| `S3_ENDPOINT` | Encrypted S3-compatible bucket endpoint (Cloudflare R2, AWS S3, or Supabase Storage) |
| `S3_REGION` | S3 region (e.g. `auto` or `ap-south-1`) |
| `S3_BUCKET` | Encrypted evidence audio & report storage bucket name |
| `S3_ACCESS_KEY_ID` | S3 API Access Key |
| `S3_SECRET_ACCESS_KEY` | S3 API Secret Key |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry DSN for frontend exception monitoring |
| `SENTRY_DSN` | Sentry DSN for serverless API exception reporting |
| `CAP_SERVER_URL` | Production custom domain URL (e.g. `https://saathsure.org`) |

### 3. Custom Domain & HTTPS
- Add custom domain (e.g., `saathsure.org`) in Vercel Domains dashboard.
- Update DNS records with CNAME `cname.vercel-dns.com` and A-record `76.76.21.21`.
- Verify automatic Let's Encrypt SSL certificate provisioning and strict HSTS headers enforced via `vercel.json`.

---

## 📱 Android Capacitor Release & Play Console Publishing

### 1. Launcher Icons & Brand Assets
- Launcher icons are configured in `android/app/src/main/res/mipmap-*` and Web icons under `/public/icons/`.
- Brand accent color `#5B2A86` is set in `manifest.json`, `styles.xml`, and `capacitor.config.ts`.

### 2. Android Manifest & Permissions Compliance
- Foreground service declarations in `android/app/src/main/AndroidManifest.xml`:
  - `FOREGROUND_SERVICE_LOCATION` (continuous GPS tracking in Protection Mode & Trip Mode)
  - `FOREGROUND_SERVICE_MICROPHONE` (emergency 10s audio recording during active SOS)
- **Zero SMS Permission Policy**: SaathSure **DOES NOT** request `android.permission.SEND_SMS` (which violates Google Play User Data and SMS policy). All offline SMS dispatches utilize the native Android SMS composer (`sms:` intent), ensuring instant 100% compliance with Play Console guidelines.

### 3. Google Services & Keystore Security
- `.gitignore` strictly excludes:
  - `google-services.json` (FCM Android client configuration)
  - `*.keystore`, `*.jks`, `keystore.properties` (Release signing credentials)
- Place `google-services.json` directly into `android/app/` on the secure build runner.

### 4. Build Signed Android App Bundle (AAB)
```bash
# 1. Export production URL for Capacitor WebView
export CAP_SERVER_URL="https://saathsure.org"

# 2. Sync web assets and Capacitor configuration
npx cap sync android

# 3. Build signed Release Android App Bundle using Gradle
cd android
./gradlew bundleRelease
```
The resulting bundle is output to:  
`android/app/build/outputs/bundle/release/app-release.aab`

### 5. Play Console Internal Testing Track
1. Navigate to Google Play Console > **Release** > **Testing** > **Internal testing**.
2. Create a new release and upload `app-release.aab`.
3. Complete the **Prominent Disclosures & Permissions Declarations**:
   - **Foreground Service (Location)**: Provide video showing active Protection Mode tracking user coordinates during an emergency.
   - **Foreground Service (Microphone)**: Declare emergency SOS evidence collection with prominent consent screen.
4. Add internal testers and publish track.

---

## 📱 Real-Phone Screen-Off Smoke Test Procedure

Validate the full end-to-end critical safety path on a physical device:

1. **Setup**:
   - Log into SaathSure on a physical Android device.
   - Configure at least one Tier-1 emergency contact with an active test phone number.
   - Ensure battery optimization is disabled for SaathSure.
2. **Start Protection Mode & Lock Screen**:
   - Tap **"Start Protection Mode"** from the home screen.
   - Verify the persistent notification: *"Protection Mode Active - SaathSure is monitoring your safety"*.
   - Turn off the phone screen and lock the device.
3. **Trigger Emergency SOS**:
   - Wake the device and press the SOS trigger (or hold SOS button for 3 seconds / trigger rapid volume button sequence).
   - Verify the 30-second loud alarm and distinct haptic vibration fire immediately.
   - Let the 5-second grace countdown expire without canceling.
4. **Distress Alert Broadcast Verification**:
   - Observe the test contact's physical phone.
   - **SMS Delivery**: Confirm receipt of the emergency SMS containing the live distress link (`https://saathsure.org/respond/<token>`) and initial GPS coordinates.
   - **Voice Call**: Confirm incoming phone call stating the automated distress text-to-speech message.
5. **Contact Acknowledgement**:
   - Open `/respond/<token>` on the test phone.
   - Tap **"I am responding / I am with her"**.
   - Confirm on the user's phone that the haptic pattern for "Contact Acknowledged" pulses and status reflects contact acknowledgement.
6. **Live Location Tracking with Screen Off**:
   - Lock the user's phone again with the screen turned completely off.
   - Walk or move 50–100 meters.
   - Verify on the test phone's live view (`/share/<token>`) that location pins and timestamp continuously update in real time.
7. **Missed Check-In Escalation Verification**:
   - Start a 1-minute Safety Check-In.
   - Lock the screen and do not acknowledge the check-in when due.
   - Allow the grace period to expire.
   - Verify that missed check-in escalation triggers immediately, dispatching emergency SMS alerts to Tier-1 contacts with the updated live location.


