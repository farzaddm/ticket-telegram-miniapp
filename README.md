# 🎟️ Ticket Telegram Mini App

A Telegram **Mini App** for buying tickets using **Stars** or **TON**.
It includes a backend (Express + TypeScript + PostgreSQL) and a Telegram bot.


## 📖 API Documentation

The API docs are available at: `http://localhost:3001/docs` (Swagger UI)


## ⚙️ Environment Setup

This project uses **two `.env` files**: one for the backend and one for the bot.

### 🔹 `backend/.env`

```env
# 📦 Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=
DB_DATABASE_NAME=ticket_miniapp_db

# 🌐 Server
PORT=3001

# 🤖 Telegram Bot
BOT_TOKEN=
TELEGRAM_WEBHOOK_SECRET=supersecret

# 💎 TON Integration
TON_API_KEY=
TON_WALLET=
```

### 🔹 `bot/.env`

```env
BOT_TOKEN=
```

## 📡 API Usage Examples

You can find example API requests in: `backend/src/request.http`