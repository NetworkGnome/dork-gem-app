# 💎 DorkGem: Google Dorking Assistant & AI Translator

<p align="center">
  <img src="./assets/sandbox.png" width="48%" alt="AI Gem Sandbox Tab" />
  <img src="./assets/builder.png" width="48%" alt="Visual Dork Builder Tab" />
</p>
<p align="center">
  <img src="./assets/explainer.png" width="48%" alt="Dork Explainer Tab" />
  <img src="./assets/setup.png" width="48%" alt="Create Official Gem Tab" />
</p>

**DorkGem** is an elegant, glassmorphic security auditing and OSINT (Open Source Intelligence) assistant. It features a curated system instruction prompt to build a custom Gemini Gem, alongside a premium interactive single-page companion dashboard that translates, compiles, parses, and executes advanced Google Dork queries.

Designed for penetration testers, security researchers, and system administrators, DorkGem aims to make passive intelligence gathering visual, understandable, and highly optimized.

---

## ✨ Features

* **💬 Virtual AI Gem Sandbox**: Enter natural language targets (e.g. *"exposed database archives on gov domains"*) and watch the assistant translate the request into primary and broad Google Dork queries, complete with operator explanations and risk indicators.
* **🛠️ Visual Dork Builder**: Build highly specific search strings step-by-step using input forms for parameters like site limits, custom file extensions, inclusions, and exclusions.
* **🔍 Dork Parser & Visual Explainer**: Paste any unfamiliar Google Dork and watch DorkGem break it down into interactive logical tokens, displaying exactly how search engine crawlers parse your query.
* **📂 Audit Template Library**: Preloaded with over **15 real-world Google Hacking Database (GHDB)** templates spanning log files, administrative entrypoints, credentials, and backups.
* **💎 Official Gem Installer**: A detailed instructions guide and copyable prompt to spin up the official Gem inside your Google Gemini UI in seconds.

---

## 🛠️ Technology Stack

* **Structure**: Semantic HTML5 with focus-trapping elements.
* **Style**: Vanilla CSS leveraging dynamic HSL theme variables, cyberpunk backdrop-blur glassmorphic modules, and interactive keyframe hover micro-animations.
* **Logic**: Lightweight, high-performance Vanilla JS (zero third-party bundle overhead).
* **Environment**: Configured with **Vite** for optimized, modular local serving.

---

## 🚀 Getting Started

### 1. Installation

First, clone this repository (or navigate to your local scratch directory):

```bash
git clone https://github.com/NetworkGnome/dork-gem-app.git
cd dork-gem-app
```

Install the light development dependencies:

```bash
npm install
```

### 2. Run Locally

Start the Vite local development server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser to experience the dashboard.

---

## 💎 Creating the Gem in Google Gemini

1. Open [Google Gemini](https://gemini.google.com).
2. Click on the **Gems** manager in the sidebar, and select **New Gem**.
3. Name the Gem `DorkGem` and add a short description.
4. Copy the complete custom prompt inside [GemPrompt.md](./GemPrompt.md) and paste it directly into Gemini's **Instructions** area.
5. Click **Publish** to permanently pin your specialized Dorking Assistant.

---

## 🛡️ Ethical & Legal Boundary Safeguard

> [!WARNING]
> **Educational and Auditing Use Only.** Google Dorking leverages passive indexing structures built by search bots and is legal for passive information gathering. However, downloading exposed confidential documents, executing credentials, or attempting unauthorized logins to interfaces discovered via search queries may violate cybersecurity regulations (e.g., the US Computer Fraud and Abuse Act or GDPR). Always ensure you have authorized permission thresholds before executing audits on target systems.
