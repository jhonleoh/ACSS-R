# ACSS-R (Assessment and Competency Support System – Reviewer)

Serverless Single Page Application (SPA) for TESDA CSS NC II review content.

**Hybrid Free-Tier Architecture (Zero Ops Cost):**
- **Cloudflare Pages**: hosts the static SPA with **unlimited bandwidth** for static assets.
- **Firebase (Spark Plan)**: Authentication + Cloud Firestore (NoSQL).
- **YouTube embeds**: stream videos externally (no Firebase Storage costs).
- **External image hosting**: store **image URLs** in Firestore (Imgur or Google Drive public links).

---

## 1) Tech Stack (Strict)
- React + Vite (TypeScript)
- Tailwind CSS (mobile-first)
- Firebase Auth (Google + Email/Password)
- Cloud Firestore

---

## 2) Local Development

### Prereqs
- Node.js 18+ recommended (works with modern Node)

### Setup
1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` from `.env.example` and fill in your Firebase web app config:

```bash
cp .env.example .env.local
```

3. Run the dev server:

```bash
npm run dev
```

---

## 3) Firebase Setup (Spark Plan)

### Enable Auth Providers
In Firebase Console:
- **Authentication → Sign-in method**
  - Enable **Email/Password**
  - Enable **Google**

### Create Firestore
- **Firestore Database** → Create database (Production mode recommended)

### Authorized Domains
- **Authentication → Settings → Authorized domains**
  - Add your Cloudflare Pages domain, e.g.:
    - `acss-r.pages.dev`
  - Add any custom domain you use.

---

## 4) Firestore Data Model

### `users/{uid}`
```js
{
  displayName: "...",
  email: "...",
  role: "student" | "admin", // UI hint only
  current_coc: 1,               // unlock logic uses this
  theme: "light" | "dark"
}
```

### `users/{uid}/progress/{cocX_loY}`
```js
{
  lo_id: "coc1_lo1",
  score: 17,
  passed: true,
  timestamp: <ServerTimestamp>
}
```

### `curriculum/coc_1`
```js
{
  title: "Install and Configure Computer Systems",
  learning_outcomes: [
    {
      lo_id: "lo1",
      title: "Assemble Hardware",
      video_id: "YouTubeVideoId",
      content_text: "Markdown recommended",
      image_url: "https://i.imgur.com/...jpg" // optional
    }
  ]
}
```

### `quizzes/coc1_lo1`
```js
{
  questions: [
    {
      q_text: "Which port is used for LAN?",
      options: ["HDMI", "RJ45", "VGA", "USB"],
      correct_index: 1
    }
  ]
}
```

---

## 5) Firestore Security Rules (No Backend)

> This project avoids Cloud Functions (to keep zero-cost). Admin access is enforced using **hardcoded admin emails** in rules.

Create / deploy rules similar to:

```c
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;

      match /progress/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }

    match /curriculum/{docId} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.token.email in ['admin@example.com'];
    }

    match /quizzes/{docId} {
      // quizzes include correct_index (client-side scoring). Require auth to read.
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.token.email in ['admin@example.com'];
    }
  }
}
```

Update the admin email list to match `VITE_ADMIN_EMAILS`.

---

## 6) Competency-Based Unlocking Logic

- Students start at `current_coc = 1`
- When a student **passes ALL Learning Outcomes** in `COC N`, the app updates:
  - `users/{uid}.current_coc = N+1`
- Route protection:
  - If user manually navigates to `/coc/2/lo/lo1` and `current_coc < 2`, they are redirected to `/dashboard`.

---

## 7) Seeding Sample Data (Admin)

This project includes an admin-only page:
- `/admin/seed`

It writes sample `curriculum` and `quizzes` docs.

**Important:** After seeding, remove or restrict this page for production use.

---

## 8) Deploy to Cloudflare Pages

### Cloudflare Pages Settings
- **Build command**: `npm run build`
- **Output directory**: `dist`

### SPA Routing Fix
This repo includes `public/_redirects` with:

```
/* /index.html  200
```

This ensures React Router works on refresh.

### Environment Variables
In Cloudflare Pages → Project → Settings → Environment variables, add:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_ADMIN_EMAILS`

Once deployed, your URL will look like:
- `https://<your-project>.pages.dev`

---

## Notes on Anti-Cheat
This build stores `correct_index` in Firestore and scores client-side (acceptable for reviewer level).
If you need stricter anti-cheat later, you can move answer validation to a secure backend (but that may require paid Firebase plans).
