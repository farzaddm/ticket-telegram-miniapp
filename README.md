# 🎟️ Ticket Telegram Mini App

A Telegram **Mini App** for buying tickets using **Stars** or **TON**.
It includes a backend (Express + TypeScript + PostgreSQL) and a Telegram bot.


## 📖 API Documentation

The API docs are available at: `http://localhost:3001/docs` (Swagger UI)


## ⚙️ Environment Setup


### 🔹 `.env`

```env
# 📦 Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=
DB_DATABASE_NAME=ticket_miniapp_db

# 🌐 Server
PORT=3001
FRONTEND_URL=
BACKEND_URL=

# 🤖 Telegram Bot
BOT_TOKEN=
TELEGRAM_WEBHOOK_SECRET=
ADMIN_ID=

# 💎 TON Integration
TON_API_KEY=
TON_WALLET=
```

## 📡 API Usage Examples

You can find example API requests in: `src/request.http`

## Setup bot webhook

You should run this in your terminal
```sh
curl -X POST "https://api.telegram.org/bot{BOT_TOKEN}/setWebhook" \
  -d "url={BACKEND_URL}/api/webhook/telegram" \
  -d "secret_token={TELEGRAM_WEBHOOK_SECRET}"
```

The result should be:

```json
{"ok":true,"result":true,"description":"Webhook was set"}
```
## 🖼️ ER Schema

The following diagram represents the **Entity–Relationship (ER) model** of database:

![ER Diagram](er/tournament-mini-app.png)
