# 🎬 YouTube Summarizer

An AI-powered web application built with **Next.js 14**, **TypeScript**, and **OpenRouter AI (Llama 3.3 70B & Gemma 4)** that converts YouTube videos into structured textbook-quality notes, actionable takeaways, and downloadable PDF study guides.

---

## 🚀 Features

- **Segment Selection**: Split any video into custom time chunks and choose only the parts you want summarized.
- **Deep Academic Notes**: Generates complete concepts, analogies, examples, code blocks, and best practices.
- **AI Fallback System**: Automatic multi-model routing to avoid rate limits and downtime.
- **PDF Export & Markdown Copy**: One-click download of textbook-formatted notes.
- **Modern Glassmorphism UI**: Beautiful, responsive dark-theme design.

---

## 🛠️ Deploy to Vercel

1. Push this repository to GitHub.
2. Go to [Vercel](https://vercel.com) and click **"Add New Project"**.
3. Import your `Youtube-Summarizer` repository.
4. Under **Environment Variables**, add:
   - **Key**: `OPENROUTER_API_KEY`
   - **Value**: `your_openrouter_api_key`
5. Click **Deploy**!

---

## 💻 Local Development

1. Clone the repository:
   ```bash
   git clone https://github.com/bhoomi1360/Youtube-Summarizer.git
   cd Youtube-Summarizer
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create `.env.local` and add your API key:
   ```env
   OPENROUTER_API_KEY=sk-or-v1-...
   ```

4. Run the development server:
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.
