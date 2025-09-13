from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from telegram.ext import Application, CommandHandler, ContextTypes
import os
from dotenv import load_dotenv
load_dotenv()

import logging
logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO
)

WELLCOME_PIC = "pictures/gift.jpg"
TOKEN = os.getenv("BOT_TOKEN")

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    keyboard = [
        [
            InlineKeyboardButton("Open app", web_app=WebAppInfo(url="https://a9a190ca5d42.ngrok-free.app")),  
            InlineKeyboardButton("Subscribe channel", url="https://t.me/TournamentGift"),
        ]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)

    await update.message.reply_photo(
        photo=open(WELLCOME_PIC, "rb"),
        caption="Welcome to my mini app! 👋",
        reply_markup=reply_markup
    )

def main():
    app = Application.builder().token(TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    print("stating bot...")
    app.run_polling()

if __name__ == "__main__":
    main()
