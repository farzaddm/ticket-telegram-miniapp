from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import Application, CommandHandler, ContextTypes
# from telegram.utils.request import Request

import logging
logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO
)

WELLCOME_PIC = "pictures/gift.jpg"
TOKEN = "7661693559:AAHYvb9lY5uxs6ov4EOcM0BKbZ9X7whz4kU"



async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    keyboard = [
        [
            InlineKeyboardButton("🚀 Start the app", url="https://t.me/YourMiniAppBot"),  
            InlineKeyboardButton("📢 Subscribe channel", url="https://t.me/TournamentGift"),
        ]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)

    await update.message.reply_photo(
        photo=open(WELLCOME_PIC, "rb"),
        caption="👋 Welcome to my mini app!",
        reply_markup=reply_markup
    )

def main():
    app = Application.builder().token(TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    print("stating bot...")
    app.run_polling()

if __name__ == "__main__":
    main()
