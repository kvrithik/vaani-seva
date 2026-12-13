# 🎙️ Vaani Seva

> **A Voice-First Civic Document Guide for Everyday Citizens in India.**

Vaani Seva bridges the digital divide for rural and semi-urban citizens navigating complex government documentation. By speaking in natural language or regional vernaculars (**English, Hindi, Kannada, and Tamil**), citizens discover exact document checklists, official fees, processing timelines, validity rules, common rejection pitfalls, and nearby Seva Kendras / CSCs before waiting in long lines.

---

## 🌟 Key Features

1. **Multilingual Voice Search & Intent Recognition**
   - Speak naturally in English, Hindi (`हिंदी`), Kannada (`ಕನ್ನಡ`), or Tamil (`தமிழ்`), including code-mixed queries (e.g., *"income certificate banwana hai"*, *"aadaya pramanapatra beku"*).
   - Fast local phonetic/keyword intent matching (<10ms) backed by an AI intent classifier (`Gemini -> Groq -> Local JSON`).
2. **13 Essential Civic Services Across 3 Categories**
   - **Identity & Personal:** PAN Card (New & Correction), Aadhaar (Address, Demographic, Mobile Update), Driving Licence, Passport, Voter ID.
   - **Household & Welfare:** Ration Card (New & Add Member), Old Age Pension.
   - **Certificates:** Income Certificate, Caste Certificate.
3. **In-Document AI Q&A Assistant ("Ask a Question")**
   - Ask follow-up questions inside any service checklist (e.g., *"What is the fee?"*, *"Can I use an electricity bill as address proof?"*).
   - Automatic AI fallback chain: **Google Gemini** → **Groq** → **Local `checklists.json` rule-based fallback**.
4. **Natural Voice Narration (TTS)**
   - Reads checklists and Q&A answers aloud using Microsoft Edge Neural TTS (`msedge-tts`) with browser Web Speech API fallback.
5. **Nearby Seva Kendra & Print Shop Finder**
   - Uses browser geolocation or manual area/pincode search with OpenStreetMap (Nominatim & Overpass APIs) to locate the nearest CSCs, Seva Kendras, internet cafés, and xerox/print shops with Google Maps directions.
6. **Privacy-First Architecture (Anti-PII Guard)**
   - Automatically detects and blocks 12-digit Aadhaar numbers and 10-character PAN numbers on both client and server (`/api` middleware) so citizens never accidentally submit sensitive IDs.
7. **Resilient Storage & Zero-Key Setup**
   - Works out of the box with **no API keys** and **no MongoDB required** (automatically falls back to local JSON storage for user accounts and saved checklist history).

---

## 🚀 Quick Start

### Option 1: Run with Node.js Locally

**Prerequisites:** Node.js 18+

```bash
# 1. Install dependencies
npm install

# 2. Start the application
npm start
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### Option 2: Run with Docker Compose

```bash
docker-compose up --build
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## ⚙️ Environment Variables

The app starts and runs with zero configuration. To enable optional cloud AI or MongoDB persistence, copy `.env.example` to `.env`:

```env
PORT=3000
JWT_SECRET=replace-this-with-a-random-string
MONGODB_URI=mongodb://127.0.0.1:27017/vaani_seva
GEMINI_API_KEY=your_gemini_api_key_here
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health & database connection status |
| `GET` | `/api/services` | Returns all 13 civic services, categories, and multilingual checklists |
| `POST` | `/api/ai/intent` | Matches a natural-language voice/text query to a `serviceId` |
| `POST` | `/api/ai/ask` | Answers follow-up questions about a specific service |
| `POST` | `/api/tts` | Generates `audio/wav` speech narration for a given text and language |
| `GET` | `/api/centers` | Finds nearby CSCs, Seva Kendras, and print shops by `lat`/`lon` or `query` |
| `POST` | `/api/auth/signup` | Creates a citizen account (MongoDB or local JSON fallback) |
| `POST` | `/api/auth/login` | Authenticates and returns a JWT token |
| `GET` | `/api/auth/me` | Returns the authenticated user's profile |
| `PATCH` | `/api/auth/language` | Updates the user's preferred language (`en`, `hi`, `kn`, `ta`, `mixed`) |

---

## 🧪 Testing

```bash
# Run the unit test suite (187 tests, no server required)
npm test

# Run the integration test suite (requires server running on port 3000)
npm run test:integration
```

---

## 🛠️ Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, ES6+ JavaScript, Web Speech Recognition API, Web Speech Synthesis
- **Backend:** Node.js, Express.js
- **AI & Voice:** Google Gemini API, Groq API, `msedge-tts`
- **Database:** MongoDB (Mongoose) with automatic local JSON fallback
- **Security:** `helmet` (CSP), `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, Anti-PII regex middleware
- **Maps & Location:** OpenStreetMap Nominatim & Overpass APIs
- **DevOps:** Docker & Docker Compose

---

## 📁 Repository Structure

```text
vaani-seva/
├── data/
│   └── checklists.json       # 13 civic services & multilingual keywords/checklists
├── models/                   # Mongoose schemas & local JSON storage fallback
├── public/
│   ├── css/                  # Responsive styling
│   ├── js/                   # Voice recognition, TTS, UI & nearby centers logic
│   └── index.html            # Main citizen-facing web app
├── routes/
│   ├── ai.js                 # /api/ai/intent and /api/ai/ask
│   ├── auth.js               # /api/auth/* endpoints
│   ├── centers.js            # /api/centers nearby Seva Kendra finder
│   ├── services.js           # /api/services checklist data
│   └── tts.js                # /api/tts voice synthesis
├── services/                 # Shared helpers (AI fallback, intent matching, centers)
├── tests/
│   ├── unit.test.js          # 187 unit tests
│   └── test.js               # Integration test suite
├── docker-compose.yml
├── Dockerfile
├── package.json
└── server.js
```
