# 🤖 Aria — AI Voice Companion

**An emotionally intelligent, voice-enabled personal AI assistant** that understands your feelings, remembers your story, and responds with a human-like voice.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🎙 **Voice Input** | Record audio → Whisper STT → instant transcription |
| 🔊 **Voice Output** | AI text → OpenAI TTS → natural human-like speech |
| 🧠 **Long-term Memory** | Semantic vector search recalls relevant facts from past chats |
| ❤️ **Emotion Detection** | GPT-powered analysis adjusts Aria's tone in real-time |
| 💬 **Streaming Chat** | SSE-based token streaming for instant, fluid responses |
| 📊 **Mood Dashboard** | Charts of your emotional patterns and conversation trends |
| 🔐 **Auth** | JWT-secured accounts with per-user preferences |
| 🎭 **5 Personalities** | Empathetic · Motivational · Analytical · Playful · Calm |

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                        │
│  AuthContext ─── ChatContext ─── useVoiceRecorder               │
│  LoginPage / ChatPage / Dashboard / MemoryPage / Settings       │
└───────────────────────────┬─────────────────────────────────────┘
                            │ REST + SSE
┌───────────────────────────▼─────────────────────────────────────┐
│                    BACKEND (Express.js)                         │
│                                                                 │
│  /api/auth    → JWT auth, preferences                          │
│  /api/chat    → GPT conversation, SSE streaming                │
│  /api/voice   → Whisper transcribe, TTS synthesize             │
│  /api/emotion → Real-time emotion analysis                     │
│  /api/memory  → Semantic memory CRUD + search                  │
│  /api/dashboard → Mood analytics                               │
│                                                                 │
│  Services:                                                      │
│  openaiService  ─── GPT-4 · Whisper · TTS · Embeddings        │
│  memoryService  ─── Cosine similarity semantic search          │
└──────┬───────────────────────────┬────────────────────────────-─┘
       │                           │
┌──────▼──────┐          ┌─────────▼──────────────────────────────┐
│  MongoDB    │          │         OpenAI APIs                    │
│  Users      │          │  GPT-4-turbo   (chat)                  │
│  Conversations          │  whisper-1     (STT)                  │
│  Messages   │          │  tts-1         (TTS)                   │
│  Memories   │          │  embeddings-3  (vector search)         │
└─────────────┘          └────────────────────────────────────────┘
```

### Data Flow — Sending a Message

```
User types/speaks
      │
      ├─ Voice path: MediaRecorder → Blob → POST /voice/transcribe
      │                                         → Whisper API → text
      │
      ▼
POST /chat/message  (or /chat/stream for SSE)
      │
      ├─ 1. Detect emotion (GPT-3.5)
      ├─ 2. Semantic memory search (cosine similarity on embeddings)
      ├─ 3. Build system prompt (personality + emotion modifier + memory context)
      ├─ 4. Call GPT-4-turbo
      ├─ 5. Generate TTS audio (optional, async)
      ├─ 6. Persist to MongoDB
      └─ 7. Background: extract + store new memories every 6 messages
      │
      ▼
Response → MessageBubble (with audio play button if TTS available)
```

---

## 📁 Project Structure

```
ai-voice-companion/
├── package.json            ← root scripts (dev, test, install:all)
├── docker-compose.yml
├── scripts/
│   └── setup.js            ← first-run setup wizard
│
├── backend/
│   ├── server.js           ← Express app entry point
│   ├── .env.example
│   ├── Dockerfile
│   ├── config/
│   │   ├── database.js
│   │   └── logger.js       ← Winston logger
│   ├── models/
│   │   ├── User.js         ← Mongoose schema
│   │   ├── Conversation.js ← Messages + emotion timeline
│   │   └── Memory.js       ← Vector embeddings store
│   ├── services/
│   │   ├── openaiService.js ← GPT, Whisper, TTS, embeddings
│   │   └── memoryService.js ← Cosine similarity search
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── chatController.js    ← Core conversation logic
│   │   ├── voiceController.js   ← Multer + transcription
│   │   ├── memoryController.js
│   │   └── dashboardController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── chatRoutes.js
│   │   ├── voiceRoutes.js
│   │   ├── emotionRoutes.js
│   │   ├── memoryRoutes.js
│   │   └── dashboardRoutes.js
│   ├── middleware/
│   │   ├── authMiddleware.js   ← JWT protect
│   │   └── errorMiddleware.js  ← Global error handler
│   └── tests/
│       └── auth.test.js
│
└── frontend/
    ├── public/index.html
    ├── .env.example
    ├── Dockerfile
    ├── nginx.conf
    └── src/
        ├── App.js              ← Router
        ├── index.js / index.css ← Design system tokens
        ├── services/api.js     ← Axios + SSE stream helper
        ├── contexts/
        │   ├── AuthContext.js
        │   └── ChatContext.js
        ├── hooks/
        │   ├── useVoiceRecorder.js ← MediaRecorder + audio level
        │   └── useAudioPlayer.js
        ├── utils/helpers.js        ← Emotion config, formatters
        └── components/
            ├── Auth/           ← Login, Register, ProtectedRoute
            ├── Chat/           ← ChatPage, MessageBubble, ChatInput,
            │                      EmotionIndicator, MemoryPage
            ├── Dashboard/      ← Recharts mood analytics
            └── Layout/         ← AppLayout, Sidebar, SettingsPage
```

---

## 🚀 Quick Start (Local)

### Prerequisites

- **Node.js 18+** — [download](https://nodejs.org)
- **MongoDB** — local install or [MongoDB Atlas](https://www.mongodb.com/atlas) (free tier)
- **OpenAI API key** — [platform.openai.com](https://platform.openai.com/api-keys)

### 1. Clone & install

```bash
git clone https://github.com/yourname/ai-voice-companion.git
cd ai-voice-companion
npm run install:all
```

### 2. Configure environment

```bash
node scripts/setup.js     # creates .env files and validates config
```

Then open **`backend/.env`** and fill in:

```env
MONGO_URI=mongodb://localhost:27017/ai-voice-companion
JWT_SECRET=your_32_char_random_secret_here
OPENAI_API_KEY=sk-...your-key...
```

All other values have sensible defaults.

### 3. Start development servers

```bash
npm run dev
```

This runs both servers concurrently:

| Service  | URL                          |
|----------|------------------------------|
| Frontend | http://localhost:3000        |
| Backend  | http://localhost:5000        |
| Health   | http://localhost:5000/health |

---

## 🐳 Docker (Full Stack)

```bash
# Copy and fill in your API keys first
cp backend/.env.example backend/.env
nano backend/.env          # set OPENAI_API_KEY, JWT_SECRET

# Launch everything
docker-compose up --build
```

Services start at:
- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- MongoDB: localhost:27017 (internal)

---

## 🔑 Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `MONGO_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | JWT signing secret (32+ chars) |
| `OPENAI_API_KEY` | ✅ | OpenAI API key |
| `PORT` | ✗ | Server port (default: 5000) |
| `OPENAI_MODEL` | ✗ | GPT model (default: gpt-4-turbo-preview) |
| `TTS_VOICE` | ✗ | Voice: nova/alloy/echo/fable/onyx/shimmer |
| `ENABLE_ELEVENLABS` | ✗ | Use ElevenLabs TTS instead of OpenAI |
| `ELEVENLABS_API_KEY` | ✗ | ElevenLabs key (if enabled) |
| `CLIENT_URL` | ✗ | Frontend URL for CORS (default: http://localhost:3000) |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
|---|---|---|
| `REACT_APP_API_URL` | `/api` | Backend API base URL |

---

## 📡 API Reference

### Auth
```
POST /api/auth/register     { name, email, password }
POST /api/auth/login        { email, password }
GET  /api/auth/me           → current user
PUT  /api/auth/preferences  { aiPersonality, voiceId, autoSpeak, theme }
```

### Chat
```
POST /api/chat/message      { content, conversationId?, inputType? }
POST /api/chat/stream       { content, conversationId? }  → SSE stream
GET  /api/chat/conversations
GET  /api/chat/conversations/:id
DELETE /api/chat/conversations/:id
POST /api/chat/conversations/:id/summarize
```

### Voice
```
POST /api/voice/transcribe  multipart/form-data (audio file) → { text }
POST /api/voice/synthesize  { text, voiceId? } → { audioUrl }
```

### Memory
```
GET    /api/memory           ?type=fact|preference|event|emotion|goal
POST   /api/memory/search    { query }  → semantic results
POST   /api/memory           { content, type, importance }
DELETE /api/memory/:id
```

### Dashboard
```
GET /api/dashboard/overview  → stats + emotion breakdown + mood trend
GET /api/dashboard/emotions  ?days=7
```

---

## 🧪 Testing

```bash
# Backend unit + integration tests
npm run test:backend

# Frontend tests
npm run test:frontend

# Both
npm test
```

### Testing Voice Input Manually

1. Open http://localhost:3000 and log in
2. Click the microphone button in the chat input
3. Allow microphone permissions when prompted
4. Speak clearly for 2–3 seconds
5. Click the stop button — Whisper transcribes and fills the text box
6. Press Enter or click Send

### Testing TTS Playback

1. Send any message in chat
2. When Aria replies, a small ▶ play button appears on the message
3. Click it to hear the response spoken in Aria's voice

---

## 🌐 Deployment

### Frontend → Vercel

```bash
cd frontend
npm run build

# Install Vercel CLI
npm i -g vercel
vercel --prod

# Set environment variable in Vercel dashboard:
# REACT_APP_API_URL = https://your-backend.onrender.com/api
```

### Backend → Render

1. Push code to GitHub
2. Create a new **Web Service** on [render.com](https://render.com)
3. Set:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
4. Add all environment variables from `backend/.env`
5. For MongoDB, use [MongoDB Atlas](https://www.mongodb.com/atlas) free tier

### Backend → Railway

```bash
cd backend
railway init
railway up
railway variables set OPENAI_API_KEY=sk-... JWT_SECRET=... MONGO_URI=...
```

---

## ⚡ Scaling Considerations

| Concern | Solution |
|---|---|
| High chat volume | Add Redis for session cache + rate limit store |
| Vector search at scale | Replace in-memory cosine with Pinecone / Qdrant |
| Audio file storage | Move uploads to AWS S3 / Cloudflare R2 |
| Multiple regions | Deploy backend on Fly.io with global edge |
| WebSocket upgrades | Replace SSE with Socket.io for bi-directional streaming |
| LLM costs | Cache common responses, use GPT-3.5 for emotion detection (already done) |

---

## 🔐 Security Notes

- Passwords hashed with bcrypt (12 rounds)
- JWT tokens expire in 7 days
- Rate limiting: 100 req/15min global, 20 req/min on AI endpoints
- All inputs validated with `express-validator`
- CORS restricted to `CLIENT_URL`
- Uploaded audio files auto-deleted after transcription
- Helmet.js security headers on all responses
- MongoDB injection protection via Mongoose

---

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit: `git commit -m 'feat: add your feature'`
4. Push & open a PR

---

## 📄 License

MIT — use freely, build something meaningful.

---

*Built with ❤️ — Aria is here for you.*
