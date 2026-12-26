# 🌸 Imar Salon — Web Portal & RAG-Powered AI Assistant

[![HTML5](https://img.shields.io/badge/Frontend-HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/Styling-CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/Language-JavaScript%20ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![OpenRouter](https://img.shields.io/badge/AI%20Engine-OpenRouter%20%2F%20GPT--4o--mini-6466E9?style=for-the-badge&logo=openai&logoColor=white)](https://openrouter.ai)

Official web platform for **Imar Salon Yogyakarta** featuring a responsive customer portal and an integrated **RAG-Powered AI Virtual Assistant**. The system dynamically syncs salon services, pricing lists, operation FAQs, and customer reviews directly from a **Supabase PostgreSQL** backend, delivering real-time, context-bounded AI support and seamless WhatsApp booking flows.

---

## 📋 Table of Contents

- [✨ Key Features](#-key-features)
- [🏗️ RAG & AI Architecture](#️-rag--ai-architecture)
- [🛠️ Tech Stack](#️-tech-stack)
- [📂 Project Structure](#-project-structure)
- [🗄️ Database Schema](#️-database-schema)
- [🚀 Quick Start & Installation](#-quick-start--installation)
- [🤖 How the RAG AI Assistant Works](#-how-the-rag-ai-assistant-works)
- [📱 Web Pages Overview](#-web-pages-overview)
- [🔒 Security & Best Practices](#-security--best-practices)
- [📜 License & Credits](#-license--credits)

---

## ✨ Key Features

### 💻 Web Portal & Customer Experience
- **🎨 Elegantly Styled UI**: Custom responsive design using modern CSS variables, glassmorphism, subtle micro-interactions, and typography powered by *Playfair Display* & *Montserrat*.
- **📸 Interactive Hero Slider**: Card-stack auto-cycling photo gallery highlighting salon styles and atmosphere.
- **💈 Dynamic Services Catalog**: Auto-populated catalog fetched asynchronously from the Supabase database.
- **🏷️ Price List Page**: Prices shown as text from the `pricing_items` table, plus the price list image that opens in a new tab.
- **⭐ Real-Time Review Carousel**: Google reviews stored in Supabase, with client-side relative times (`timeAgo`), initial-letter avatar fallback, and an auto-sliding carousel that pauses on hover.

### 🤖 Smart AI Assistant (RAG Engine)
- **🧠 Dynamic Database Retrieval**: Fetches real-time catalog items, pricing structures, and FAQs from Supabase to serve as grounding context.
- **🎯 Scope Bounding & Fallback**: Programmatically restricted to respond *only* to Imar Salon queries, preventing hallucination or off-topic usage.
- **💬 Direct WhatsApp Booking CTA**: Automatically detects booking intent and appends dynamic WhatsApp reservation call-to-action buttons.
- **🔐 Server-Side AI Proxy**: A Supabase Edge Function holds the OpenRouter key, builds the prompt from the database (cached for 5 minutes) and calls the model, so no secret ever reaches the browser.

---

## 🏗️ RAG & AI Architecture

The AI Virtual Assistant uses a **Retrieval-Augmented Generation (RAG)** pipeline. The browser only sends the chat history to the `imar-chat` **Supabase Edge Function**; the function reads services, prices and FAQs from Supabase, injects them into the **GPT-4o-mini** system prompt, and calls OpenRouter with a key stored as a function secret.

```mermaid
flowchart TD
    subgraph Client ["Client Browser (Vanilla JS)"]
        User["User asks a question"] --> Invoke["supabase.functions.invoke('imar-chat')"]
        Format["formatAiReply(): escape HTML, keep strong/br, add WA CTA"] --> ChatBubble["Render bubble in chat window"]
    end

    subgraph Edge ["Supabase Edge Function: imar-chat"]
        Invoke --> Validate["Validate & cap messages"]
        Validate --> Context["loadContext() (5 min cache)"]
        Context --> Prompt["buildSystemPrompt()"]
        Prompt --> Call["POST to OpenRouter with OPENROUTER_API_KEY secret"]
    end

    subgraph DB ["Supabase PostgreSQL"]
        S1[("services")]
        S2[("pricing_items")]
        S3[("faqs")]
    end

    Context --> S1 & S2 & S3
    Call --> LLM["openai/gpt-4o-mini"]
    LLM --> Reply["{ reply }"] --> Format
```

---

## 🛠️ Tech Stack

| Domain | Technology / Library | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5 / Vanilla CSS3 / JavaScript (ES6+ Modules) | Lightweight, zero-dependency, ultra-fast web rendering |
| **Backend & DB** | [Supabase](https://supabase.com/) (PostgreSQL DB) | Storing services, pricing, customer reviews & FAQs |
| **AI LLM Gateway** | [OpenRouter API](https://openrouter.ai/) via a Supabase Edge Function (Deno) | Gateway to execute `openai/gpt-4o-mini` without exposing the key |
| **Typography** | Google Fonts (*Montserrat*, *Playfair Display*) | Premium aesthetic and luxury styling |
| **Icons & Media** | SVG Inline Icons & Optimized WebP Assets | Fast page performance & crisp visuals |

---

## 📂 Project Structure

```
Saloon_1_Simple_Web/
├── README.md                          # Project documentation
├── .github/workflows/
│   └── supabase-ping.yml              # Pings Supabase every 2 days so the free project is not paused
├── supabase/functions/
│   └── imar-chat/index.ts             # Edge Function: builds the prompt & calls OpenRouter server-side
└── imar-saloon/                       # Application root (static site)
    ├── index.html                     # Landing page (hero, services, reviews carousel)
    ├── assets/                        # WebP photos, logos & price list image
    ├── connection/
    │   └── supabase.js                # Supabase ESM client (publishable key only)
    ├── css/
    │   ├── aboutPage.css              # About page & map
    │   ├── assistant.css              # AI floating chat widget
    │   ├── mainPage.css               # Landing page & global responsive styles
    │   ├── pricingPage.css            # Price list page
    │   └── reviewPage.css             # Review grid page
    ├── js/
    │   ├── assistant.js               # Chat widget; calls the imar-chat Edge Function
    │   ├── escape.js                  # HTML escaping helpers for database & AI content
    │   ├── pricing.js                 # Price list loader from Supabase
    │   ├── reveal.js                  # Scroll-reveal fade-in animations
    │   ├── reviews.js                 # Review fetching, carousel & grid
    │   └── services.js                # Services loader from Supabase
    └── pages/
        ├── aboutPage.html             # About us, opening hours, Leaflet map
        ├── pricingPage.html           # Price list
        └── reviewPage.html            # All customer reviews
```

---

## 🗄️ Database Schema

The backend database runs on **Supabase PostgreSQL**. The table structures supporting the application and AI context retrieval are outlined below:

### 1. `services`
Top-level service categories (also shown as cards on the landing page).
```sql
CREATE TABLE services (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name TEXT NOT NULL,
    description TEXT,
    image TEXT              -- path relative to imar-saloon/, e.g. assets/photo2.webp
);
```

### 2. `pricing_items`
Individual service prices linked to `services`.
```sql
CREATE TABLE pricing_items (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    service_id BIGINT REFERENCES services(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    price NUMERIC NOT NULL,
    is_starting_price BOOLEAN DEFAULT FALSE
);
```

### 3. `faqs`
Frequently asked questions injected into the assistant's prompt.
```sql
CREATE TABLE faqs (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL
);
```

### 4. `reviews`
Customer reviews shown on the landing page and review page, newest `date` first.
```sql
CREATE TABLE reviews (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name TEXT NOT NULL,
    avatar TEXT,            -- http(s) image URL; falls back to an initial
    rating NUMERIC CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT NOT NULL,
    date TIMESTAMP WITH TIME ZONE
);
```

All four tables only need public **read** access (RLS `SELECT` policy for `anon`). No table should allow public writes.

---

## 🚀 Quick Start & Installation

### Prerequisites
- Modern web browser (Chrome, Edge, Firefox, Safari) with ES6 module support.
- A local HTTP web server (e.g., VS Code **Live Server** or `npx serve`).

### Step 1: Clone the Repository
```bash
git clone https://github.com/CrowZF01/Saloon_1_Simple_Web.git
cd Saloon_1_Simple_Web
```

### Step 2: Serve the Application
Since the application uses standard JavaScript ES Modules (`import/export`), run it through a local HTTP server:

**Using Node.js / `npx serve`:**
```bash
npx serve imar-saloon
```

**Using VS Code Live Server:** right-click `imar-saloon/index.html` and select **"Open with Live Server"**.

### Step 3: Deploy the AI Assistant Edge Function
The chat widget needs the `imar-chat` function. With the [Supabase CLI](https://supabase.com/docs/guides/cli):
```bash
supabase login
supabase secrets set OPENROUTER_API_KEY=<your-openrouter-key> --project-ref jzkvlgvnhlgvmumgqxpq
supabase functions deploy imar-chat --no-verify-jwt --project-ref jzkvlgvnhlgvmumgqxpq
```
`--no-verify-jwt` is required because the site uses a publishable key (`sb_publishable_…`), which is not a JWT.

---

## 🤖 How the RAG AI Assistant Works

1. **Server-side context**: The `imar-chat` Edge Function loads services, pricing and FAQs from Supabase and caches them in memory for 5 minutes.
2. **Prompt building**: `buildSystemPrompt()` (in `supabase/functions/imar-chat/index.ts`) formats the records into the system prompt. The browser cannot change this prompt; it only sends up to 10 user/assistant messages of at most 1,000 characters each.
3. **Strict persona control**: System instructions direct the model to answer politely, stick to the listed prices/services, reject unrelated queries (e.g., math, coding), and address customers warmly as *"Kak"*.
4. **Safe rendering & WhatsApp CTA**: `formatAiReply()` in `js/assistant.js` escapes the reply, keeps only `<strong>` and `<br>`, and appends a WhatsApp booking button when the reply mentions booking or reservation.

---

## 📱 Web Pages Overview

- **`index.html` (Beranda)**: Full landing experience featuring brand values, hero photo carousel, highlighted services grid, real-time review slider, and booking CTA.
- **`pages/pricingPage.html` (Daftar Harga)**: Prices per service from Supabase, the price list image (tap to open it full size), and a WhatsApp CTA.
- **`pages/reviewPage.html` (Ulasan)**: Grid of all customer reviews from Supabase, with a "Write a review" link to Google.
- **`pages/aboutPage.html` (Tentang Kami)**: Salon story, opening hours, location details with map integration, and contact channels.

---

## 🔒 Security & Best Practices

- **No secrets in the browser**: The OpenRouter key is stored only as an Edge Function secret (`OPENROUTER_API_KEY`). The site ships just the Supabase publishable key, which can only read the public tables.
- **Escaped content**: Everything read from the database or returned by the AI is HTML-escaped before rendering (`js/escape.js`); avatar images only accept `http(s)` URLs.
- **Bounded AI proxy**: The Edge Function builds the system prompt itself and caps message count and length, so it cannot be used as a general-purpose free LLM endpoint.
- **Graceful fallback**: If the assistant is unreachable, the widget shows a WhatsApp link instead.

---

## 📜 License & Credits

- **Owner**: Imar Salon Yogyakarta
- **Developer**: [CrowZF01](https://github.com/CrowZF01)
- **Built with**: HTML5, Vanilla CSS, JS ESM, Supabase & OpenRouter AI Engine.

&copy; 2026 Imar Salon. Hak Cipta Dilindungi.
