# 🎙️ Vaani Seva 

> **A Voice-First Civic Document Guide for Everyday Citizens in India.**

Vaani Seva bridges the digital divide for rural and semi-urban citizens navigating complex government documentation. By speaking in natural language or regional vernaculars (English, Hindi, Kannada, Tamil, etc.), citizens discover exact checklist requirements, fees, validity rules, and common rejection pitfalls for critical government certificates (Income Certificate, Caste Certificate, Aadhaar, PAN Card, Ration Card, Voter ID, Driving Licence, and more) before waiting in long lines at Seva Kendras.

---

## 🚀 Quick Start (Zero-Key Setup)

This prototype requires **NO API keys** to run. It runs out of the box with zero configuration!

### Option 1: Run with Docker Compose (Recommended for Hackathon Evaluators)

Start the app with a single command:
```bash
docker-compose up --build
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

### Option 2: Run with Node.js Locally

**Prerequisites:** Node.js 18+ installed.

```bash
# 1. Install dependencies
npm install

# 2. Start the application
npm start
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## ⚙️ Environment Variables & Secrets Policy

The project conforms strictly to the zero-key evaluation policy:
- **No secret keys required**: The application will start and render its full main screen without any `.env` file or API keys.
- **Resilient Fallback Storage**: If MongoDB is not running locally, the server automatically defaults to resilient local JSON storage for user profiles and offline checklist saves.
- **Optional `.env` file**: A `.env.example` template is provided with placeholder values for reference:
  ```env
  PORT=3000
  JWT_SECRET=replace-this-with-a-random-string
  MONGODB_URI=mongodb://127.0.0.1:27017/vaani_seva
  GEMINI_API_KEY=your_gemini_api_key_here
  GROQ_API_KEY=
  GROQ_MODEL=llama-3.3-70b-versatile
  ```
- **Automatic AI Fallback Chain (`Gemini -> Groq -> Local JSON`)**: Voice intent and Q&A try Gemini first (10s timeout), automatically fail over to Groq (`GROQ_API_KEY` + `GROQ_MODEL`) on rate limits (`429`), errors, timeouts, or missing keys, and fall back to local `data/checklists.json` matching if neither API is available.

---

## 🌟 Key Features

1. **Multilingual Voice Search & Intent Recognition**
   - Click the microphone and speak naturally (e.g., *"I need an Income Certificate"*, *"Aadhaar card update"*, *"How to apply for PAN"*).
   - Built with smart phonetic and keyword matching across English, Hindi, Kannada, and Tamil terms.
2. **Interactive Service Modals & Document Checklists**
   - Step-by-step breakdown of mandatory documents, proof of address, identity proofs, fees, processing timelines, and official portal links.
3. **"Ask a Question" In-Document Assistant**
   - Inside any service checklist, citizens can type or speak questions (e.g., *"What is the fee?"*, *"Can I use electricity bill as address proof?"*).
   - Instant voice narration of exact rules and guidelines.
4. **Privacy-First Architecture (Anti-PII Guard)**
   - Protects users by rejecting and clearing sensitive numbers (12-digit Aadhaar, 10-character PAN) on the client and server side.
5. **Speech Synthesis (TTS)**
   - Reads checklists aloud in the user's selected regional accent or local language.

---

## 🧪 Architecture & Tech Stack

- **Frontend:** Responsive Vanilla HTML5 / Modern CSS3 / JavaScript (ES6+), Web Speech Recognition API & Web Speech Synthesis.
- **Backend:** Node.js & Express.js.
- **Security & Reliability:** Helmet (Content Security Policy), Rate Limiting, PII Regex sanitization, Net Socket Mongo fallback.
- **Containerization:** Docker & Docker Compose exposing port `3000:3000`.

---

## 📁 Repository Structure

```
vaani-seva/
├── data/
│   └── checklists.json       # Exhaustive civic document database & multi-language keywords
├── public/
│   ├── css/                  # Styling & responsive design
│   ├── js/                   # Voice recognition, TTS narration, and UI logic
│   └── index.html            # Main citizen-facing dashboard
├── routes/
│   ├── auth.js               # User management (with local JSON fallback)
│   ├── services.js           # Document checklists & contextual Q&A handler
│   └── tts.js                # Voice audio route
├── .dockerignore
├── .env.example              # Sample environment template
├── docker-compose.yml        # One-command orchestration
├── Dockerfile                # Production-ready Node container image
├── package.json
├── server.js                 # Express server & fallback resilience logic
└── README.md
```
