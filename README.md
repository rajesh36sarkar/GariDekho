<div align="center">

# 🏍️ GariDekho

**A hyper-local, AI-powered vehicle marketplace connecting buyers directly with verified dealers in rural & semi-urban West Bengal.**

Buyers search or ask the AI assistant, save searches to get notified when a match appears, compare vehicles side-by-side, and reach a dealer by call, WhatsApp, or in-app chat. Dealers get a real CRM (leads, analytics, demand insights), AI listing tools, and a tiered subscription (Free Trial → Pro → Pro Max).

[![Live Demo](https://garidekho.in/)](#-live-demo)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Firebase](https://img.shields.io/badge/Firebase-Auth-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/license-unlicensed-lightgrey?style=for-the-badge)](#-license)

[Live Demo](#-live-demo) · [Features](#-features) · [Tech Stack](#-tech-stack) · [Getting Started](#-getting-started) · [Project Structure](#-project-structure)

</div>

---

## 📍 Overview

GariDekho ("look at the car" in Bengali/Hindi) is a Next.js marketplace built for a specific,
underserved use case: rural and semi-urban towns where people want to buy or sell a bike,
scooter, or car locally, but existing marketplaces are either too broad (no real geo-relevance)
or too heavy (payments, escrow, in-app chat — none of which the target users actually want).

The MVP covers seven launch towns in West Bengal: **Kalna, Nabadwip, Purbasthali, Katwa,
Jirat, Santipur, and Bainchi.**

> 🇮🇳 Fully localized — the entire app is available in **English, Bengali (বাংলা), and Hindi (हिन्दी)**.

---

## 🔗 Live Demo

| | |
|---|---|
| **Live URL** | [`https://your-deployment-url.vercel.app`](https://your-deployment-url.vercel.app) <!-- TODO: replace with your actual Vercel URL --> |
| **Admin panel** | `/admin` *(staff-only — see [Making yourself an admin](#-making-yourself-an-admin))* |
| **Status** | 🟢 Core marketplace + dealer CRM + chat + tiered subscriptions live. Razorpay is wired up in test mode — see [Known Gaps](#-roadmap--known-gaps) before taking real payments. |

<!-- TODO: add a screenshot or GIF of the home feed / listing detail page here, e.g.
<p align="center"><img src="docs/screenshot-home.png" width="700" alt="GariDekho home feed" /></p>
-->

---

## ✨ Features

**Public marketplace**
- 📍 Radius search from the buyer's live location (2dsphere geo-index)
- 🔍 Filter by vehicle type, brand, price range, and year, or just ask the AI assistant in plain English/Bengali/Hindi
- 🖼️ Listing detail pages with photo gallery, and **WhatsApp / Call / in-app Chat** buttons to reach the seller directly
- ⚖️ Compare up to 3 vehicles side-by-side
- ❤️ Wishlist (save vehicles and dealers) and Saved Searches — get notified the moment a matching listing appears
- 🏪 Public dealer profile pages, with the option to follow a dealer for new-inventory alerts
- ⭐ Ratings & reviews, with seller replies and a report-a-fake-review flow

**Auth & onboarding**
- Google Sign-In and Email/Password login (Firebase Authentication)
- Role selection for new users — **Individual** seller vs. **Dealer**
- Guided profile-completion flow with phone OTP verification

**Seller dashboard** (`/dashboard`)
- Edit profile & profile photo
- Post a vehicle (photo count & active-listing limits enforced server-side, based on role + subscription tier)
- View, delete, and message buyers about your own listings

**Dealer tools**
- **Subscription tiers**: Free Trial (90 days) → Pro → Pro Max — see `lib/subscriptionTiers.js` for exactly what each tier unlocks
- **Lead CRM** — every Call/WhatsApp/Chat contact becomes a tracked lead with a status pipeline (New → Contacted → Negotiating → Won/Lost)
- **In-app messaging inbox** — polling-based (this app has no persistent-connection infrastructure — see `models/Message.js`)
- **Analytics** (Pro+) — views, saves, leads, conversion rate, views-over-time
- **Demand Insights** (Pro Max only) — nearby unmatched buyer searches and AI-chat search intent, i.e. "what should I stock"
- **AI tools** (Pro+) — generate a listing description + title from the vehicle's details (`lib/ai.js`, provider-agnostic — currently OpenAI)
- Automatic same-seller duplicate-listing detection, reviewed by admins
- Dealer badge (and a distinct Pro Max badge) shown across the marketplace

**Admin panel** (`/admin`, staff only)
- Platform-wide stats (users, listings, subscriptions, growth)
- User management — ban/unban, change role, set a dealer's subscription tier directly
- Listing moderation — feature/unfeature, change status, delete, duplicate-listing review queue
- Reported-review moderation queue (separate from the automatic low-rating flag)

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 14](https://nextjs.org/) (Pages Router) + React 18 |
| **Styling** | [Tailwind CSS](https://tailwindcss.com/) |
| **Backend** | Next.js API Routes (Node) |
| **Database** | [MongoDB Atlas](https://www.mongodb.com/atlas) via [Mongoose](https://mongoosejs.com/) — `2dsphere` index for radius search |
| **Auth** | [Firebase Authentication](https://firebase.google.com/products/auth) (Google + Email/Password) → app-issued JWT → MongoDB is the single source of truth for user records |
| **Media** | [Cloudinary](https://cloudinary.com/) — signed uploads straight from the browser |
| **AI** | [OpenAI](https://platform.openai.com/) (`gpt-4o-mini`) — buyer search assistant + dealer listing-copy generator, behind a provider-agnostic interface (`lib/ai.js`) |
| **Payments** | [Razorpay](https://razorpay.com/) — dealer subscriptions + priority-post boosts |
| **i18n** | [react-i18next](https://react.i18next.com/) — Bengali + Hindi + English |
| **Hosting** | [Vercel](https://vercel.com/) |

> **Note:** Firestore is intentionally not used anywhere — MongoDB is the single source of truth for both users and listings.

---

## 🚀 Getting Started

### Prerequisites

You'll need accounts for:

- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
- A [Firebase](https://console.firebase.google.com/) project with **Google** + **Email/Password** sign-in enabled
- A [Cloudinary](https://cloudinary.com/) account

### Installation

```bash
git clone https://github.com/<your-org>/garidekho.git
cd garidekho
npm install
cp .env.example .env.local   # fill in every value — see comments in the file
npm run dev
```

The app will be running at **http://localhost:3000**.

### Environment Variables

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret used to sign the app's own session JWTs |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Base64-encoded Firebase service-account JSON (server-side) |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase client SDK config (API key, project ID, etc.) |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Web Push certificate key pair, for browser push notifications |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary credentials for signed uploads |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `NEXT_PUBLIC_RAZORPAY_KEY_ID` / `RAZORPAY_WEBHOOK_SECRET` | Razorpay credentials for dealer subscriptions + priority-post payments — use test-mode keys until you've run a full test-mode payment pass |
| `OPENAI_API_KEY` | Powers the AI search assistant + dealer description generator. **No permanent free tier** — new accounts get trial credit that expires; see `lib/ai.js` for how to swap to a free-tier provider instead |

See `.env.example` for the full list, with links to exactly where to find each key.

### Making yourself an admin

There's no signup flow that creates an admin by design — sign up normally in the app first, then run:

```bash
MONGODB_URI="your-connection-string" npm run make-admin -- you@example.com
```

(or your phone number instead of email). After that you'll see an **Admin** link in the
header, and every admin after the first can be promoted from `/admin/users` instead of
touching the database again.

---

## 📁 Project Structure

```
GariDekho/
├── public/
│   └── locales/           # en / bn / hi translation files
├── scripts/
│   └── make-admin.js      # one-time admin bootstrap script
├── src/
│   ├── components/        # UI, organized by feature (auth, listing, admin, dealer, ...)
│   ├── context/            # AuthContext — session, login/signup, role selection
│   ├── hooks/              # useAuth, useLocation, useTranslation
│   ├── lib/                 # mongodb, firebase, cloudinary, auth, i18n, constants
│   ├── middleware/         # authenticate() / authenticateAdmin() API guards
│   ├── models/               # Mongoose schemas — User, Vehicle, Payment, Lead, Message,
│   │                          #   Wishlist, SavedSearch, Rating, Event, ChatLog, and more
│   └── pages/
│       ├── api/            # all backend routes (auth, listings, user, admin)
│       ├── admin/          # staff-only admin panel
│       ├── auth/           # login / signup
│       ├── dealer/[id]     # public dealer profile
│       ├── listing/         # listing detail + "post a vehicle"
│       └── dashboard.jsx   # seller dashboard
└── package.json
```

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run make-admin -- <email\|phone>` | Grant admin access to an existing user |

---

## 🗺️ Roadmap / Known Gaps

- **Razorpay is wired up but not verified against real payments** — it's a real integration (order creation, checkout, signature verification, webhook), but was built and reviewed without live Razorpay credentials available. Run a full test-mode pass (test keys are `rzp_test_...`, same API shape as live) before taking a real payment. See `lib/razorpay.js`.
- **Subscription pricing is placeholder** — `lib/constants.js` `SUBSCRIPTION_PLANS` has reasonable-looking amounts, not a real pricing decision. Update before going live.
- **Phone-first login** — the original spec's phone-OTP-only login
  (`components/auth/PhoneAuth.jsx`) isn't wired into any page yet; Google + email/password
  covers login today. (Phone OTP verification *is* used elsewhere, in the profile-completion flow.)
- **No live-database testing** — every feature in this codebase was built and verified by a full `next build` plus careful code review, not by running against a live MongoDB instance in the environment it was built in. Worth a real end-to-end pass (signup → post a listing → contact a dealer → subscribe → chat) before relying on it in production.
- **Personalized feed / buyer-intent scoring / matching-algorithm tuning** — deliberately not built yet. These need real usage history to be genuinely personalized rather than an arbitrary formula; the event-logging groundwork for them exists (`models/Event.js`) but needs real traffic to accumulate first. See the roadmap doc for the full reasoning.

---

## 🧪 QA Status

This codebase has gone through multiple rounds of feature development with careful code
review at each step (see commit history / development notes) — but has NOT been
click-tested against a live database in the environment it was built in (no MongoDB
instance was available there). Treat every feature as "verified by build + review",
not "verified by running it" until you've done your own pass against a real database.

---

## 🤝 Contributing

Issues and PRs are welcome. Please open an issue describing the change before submitting
a large PR, and make sure `npm run build` passes locally before pushing.

---

## 📄 License

No license has been chosen yet — this is a real decision for you to make (MIT, proprietary,
or something else), not one this build made on your behalf. Add a `LICENSE` file and update
this section once you've decided.

---

## 👤 Author

<!-- TODO: fill in -->
**RAJESH SARKAR**
📧 [rajesh36.sarkar@gmail.com](mailto:your.email@example.com) · 🔗 [GitHub](https://github.com/rajesh36sarkar) · 💼 [LinkedIn](https://linkedin.com/in/rajesh36sarkar)

<div align="center">

Made with ❤️ for buyers and sellers in rural West Bengal.

</div>
