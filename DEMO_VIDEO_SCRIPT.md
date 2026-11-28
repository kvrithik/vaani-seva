# 🎬 Vaani Seva — 3-Minute Demo Video Script & Storyboard

> **Submission Requirement:** Public or unlisted YouTube video, 3 minutes or less. Demonstrates the product working live.

---

## Video Outline & Timing (Total: 2 min 45 sec)

### 0:00 – 0:30 | Introduction & The Problem
- **Visual:** Show title card "Vaani Seva (वाणी सेवा) — Voice-First Civic Document Guide". Cut to webcam/screen or photos of long queues at government Seva Kendras.
- **Narrator Voiceover:**
  > *"Every year, millions of Indian citizens take leaves from work and travel to government Seva Kendras, only to be turned away because they missed one single document or brought the wrong proof. Official portals are confusing and full of jargon. We built **Vaani Seva** — a voice-first assistant that gives citizens the exact verified document checklist before they leave home."*

---

### 0:30 – 1:00 | Docker & Zero-Key Launch (Proof of Technical Evaluation)
- **Visual:** Terminal screen showing:
  ```bash
  docker-compose up --build
  ```
  Highlight that the app builds and starts cleanly on port 3000 **without any API keys or secret tokens**.
- **Narrator Voiceover:**
  > *"Vaani Seva is built to run effortlessly with a single Docker command. It requires zero secret keys and includes an automatic resilient offline storage engine, meaning it runs reliably on any device or evaluation server."*

---

### 1:00 – 1:45 | Core Demo: Voice Search & Multi-Service Discovery
- **Visual:** Browser showing `http://localhost:3000`. Click the microphone button.
- **Actions:**
  1. Click the Mic button.
  2. Speak aloud: *"I need an Income Certificate."*
  3. Show the UI recognizing the voice, matching the intent, and opening the **Income Certificate** modal.
  4. Show another query: *"Aadhaar card update"* or *"How to apply for PAN"*.
  5. Demonstrate the language switch (e.g., English / Hindi / Regional).
- **Narrator Voiceover:**
  > *"Citizens don't need to know technical terms. They simply tap the mic and speak in their everyday language. Vaani Seva recognizes the intent and opens a crystal-clear checklist: mandatory identity proofs, address proofs, government fees, and expected delivery days."*

---

### 1:45 – 2:15 | "Ask a Question" Feature & Spoken Narration
- **Visual:** Inside the Income Certificate modal:
  1. Click the "Ask a Question" button.
  2. Type or speak: *"Can I use an electricity bill as address proof?"* or *"What is the official fee?"*
  3. Show the system providing an immediate verified response and reading the answer aloud via text-to-speech.
  4. Demonstrate the "Read Aloud" button narrating the checklist rules.
- **Narrator Voiceover:**
  > *"Have a doubt about a specific document? Citizens can ask questions directly inside the service modal. The assistant clarifies acceptable proofs and reads answers aloud in clear audio — making it accessible for semi-literate users."*

---

### 2:15 – 2:35 | Privacy Guard (Anti-PII Protection)
- **Visual:** Try speaking or typing a fake 12-digit Aadhaar number into the search or input.
- **Action:** Show the system immediately warning and sanitizing the sensitive ID without storing it.
- **Narrator Voiceover:**
  > *"Vaani Seva is built with citizen privacy first. Our built-in Anti-PII shield detects and rejects Aadhaar and PAN numbers so users never accidentally expose their sensitive data."*

---

### 2:35 – 2:50 | Conclusion & Impact
- **Visual:** Return to main dashboard showing all available services. Display contact and GitHub link.
- **Narrator Voiceover:**
  > *"Vaani Seva empowers everyday Indians to navigate government services with confidence and dignity, saving time and money. Thank you!"*

---

## 💡 Quick Tips for Recording:
1. **Tool to record:** Use **OBS Studio** or **Loom** (free, quick export to YouTube).
2. **Audio:** Speak clearly near the microphone when demonstrating the voice commands.
3. **Upload setting:** Upload to YouTube as **Unlisted** or **Public**. Title: *"Vaani Seva — Hackathon Demo Prototype"*.
