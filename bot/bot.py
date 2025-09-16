from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from telegram.ext import (
    Application,
    CommandHandler,
    ContextTypes,
    ConversationHandler,
    MessageHandler,
    CallbackQueryHandler,
    filters,
)
import os
from dotenv import load_dotenv
load_dotenv()
from db import get_user_info, create_tournament_in_db, addBlackTicket


import logging
logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO
)

WELLCOME_PIC = "pictures/gift.jpg"
TOKEN = os.getenv("BOT_TOKEN")
ADMIN_PASSWORD = "1234"

ADMIN_AUTH, MENU, START_TOURNAMENT, TOURNAMENT_TON, TOURNAMENT_STAR, USERS_INFO, SEND_USER_ID, SEND_USER_MESSAGE = range(8)

def admin_menu_keyboard():
    return InlineKeyboardMarkup([
        [InlineKeyboardButton("Start Tournament", callback_data="start_tournament")],
        [InlineKeyboardButton("See Users Info", callback_data="users_info")],
        [InlineKeyboardButton("Send Message to User", callback_data="send_message")],
        [InlineKeyboardButton("🚪 Exit Admin Mode", callback_data="exit_admin")]
    ])

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    args = context.args
    telegram_id = str(update.message.from_user.id)
    username = update.message.from_user.username
    first_name = update.message.from_user.first_name
    last_name = update.message.from_user.last_name
    print("username:", username,"name:", first_name, last_name)
    if args:
        try:
            refral_code = args[0]
            addBlackTicket(refral_code, telegram_id, username, first_name, last_name)
        except ValueError:
            pass
    keyboard = [
        [
            InlineKeyboardButton("Open app", web_app=WebAppInfo(url="https://instructional-tar-farming-apparent.trycloudflare.com")),  
            InlineKeyboardButton("Subscribe channel", url="https://t.me/TournamentGift"),
        ]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)

    await update.message.reply_photo(
        photo=open(WELLCOME_PIC, "rb"),
        caption="Welcome to my mini app! 👋",
        reply_markup=reply_markup
    )

# ----------------------- ADMIN PANEL ------------------------
async def admin_entry(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text("🔑 Please enter the admin password:")
    return ADMIN_AUTH


async def check_password(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.message.text == ADMIN_PASSWORD:
        await update.message.reply_text("✅ Access granted.")
        await update.message.reply_text("📋 Admin Menu:", 
                                        reply_markup=admin_menu_keyboard())
        return MENU
    else:
        await update.message.reply_text("❌ Wrong password. Access denied.")
        return ConversationHandler.END


async def menu_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()

    if query.data == "start_tournament":
        await query.edit_message_text(
            "🎫 Enter the start ticket number (or type '0' for default):",
            reply_markup=InlineKeyboardMarkup([
                [InlineKeyboardButton("⬅️ Back to Menu", callback_data="back_to_menu")],
            ])
        )
        return START_TOURNAMENT

    elif query.data == "users_info":
        result = get_user_info(page=1, page_size=10)
        user_info = "\n".join(
            [f"• TelegramId: `{user.telegramId}` (Tickets: {user.yellowTickets})" for user in result]
        ) or "No users found."

        await query.edit_message_text(
            f"👥 Users Info: \n{user_info}",
            reply_markup=InlineKeyboardMarkup([
                [InlineKeyboardButton("⬅️ Back to Menu", callback_data="back_to_menu")],
            ]),
        )
        return USERS_INFO

    elif query.data == "send_message":
        await query.edit_message_text(
            "✉️ Please enter the User ID you want to send a message to:",
            reply_markup=InlineKeyboardMarkup([
                [InlineKeyboardButton("⬅️ Back to Menu", callback_data="back_to_menu")],
            ])
        )
        return SEND_USER_ID

    elif query.data == "back_to_menu":
        await query.edit_message_text("📋 Admin Menu:", reply_markup=admin_menu_keyboard())
        return MENU

    elif query.data == "exit_admin":
        await query.edit_message_text("🚪 Exiting admin mode. Bye!")
        return ConversationHandler.END


async def start_tournament(update: Update, context: ContextTypes.DEFAULT_TYPE):
    ticket_number = update.message.text.strip()
    if ticket_number == "0":
        ticket_number = "2500"

    context.user_data["tickets"] = int(ticket_number)
    await update.message.reply_text("💰 Enter TON value:")
    return TOURNAMENT_TON

async def get_tournament_ton(update: Update, context: ContextTypes.DEFAULT_TYPE):
    ton_value = update.message.text.strip()
    context.user_data["ton"] = int(ton_value)

    await update.message.reply_text("⭐ Enter Star value:")
    return TOURNAMENT_STAR

async def get_tournament_star(update: Update, context: ContextTypes.DEFAULT_TYPE):
    star_value = update.message.text.strip()
    tickets = context.user_data.get("tickets")
    ton = context.user_data.get("ton")
    star = int(star_value)

    message = create_tournament_in_db(tickets, ton, star)

    await update.message.reply_text(message)
    await update.message.reply_text("📋 Admin Menu:", reply_markup=admin_menu_keyboard())
    return MENU


async def get_user_id(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user_id = update.message.text.strip()

    context.user_data["target_user_id"] = int(user_id)
    await update.message.reply_text(
        "✅ Got the User ID.\n\nNow enter the message you want to send:",
    )
    return SEND_USER_MESSAGE


async def get_user_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    message_text = update.message.text
    user_id = context.user_data.get("target_user_id")

    try:
        await context.bot.send_message(chat_id=user_id, text=message_text)
        await update.message.reply_text("✅ Message sent successfully!")
    except Exception as e:
        await update.message.reply_text(f"❌ Failed to send message: {e}")

    await update.message.reply_text("📋 Admin Menu:", reply_markup=admin_menu_keyboard())
    return MENU


async def cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text("🚪 Exiting admin mode.")
    return ConversationHandler.END



def main():
    app = Application.builder().token(TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    
    # Admin conversation
    admin_conv = ConversationHandler(
        entry_points=[CommandHandler("admin", admin_entry)],
        states={
            ADMIN_AUTH: [MessageHandler(filters.TEXT & ~filters.COMMAND, check_password)],
            MENU: [CallbackQueryHandler(menu_handler)],
            START_TOURNAMENT: [MessageHandler(filters.TEXT & ~filters.COMMAND, start_tournament)],
            TOURNAMENT_TON: [MessageHandler(filters.TEXT & ~filters.COMMAND, get_tournament_ton)],
            TOURNAMENT_STAR: [MessageHandler(filters.TEXT & ~filters.COMMAND, get_tournament_star)],
            USERS_INFO: [CallbackQueryHandler(menu_handler)],
            SEND_USER_ID: [MessageHandler(filters.TEXT & ~filters.COMMAND, get_user_id)],
            SEND_USER_MESSAGE: [MessageHandler(filters.TEXT & ~filters.COMMAND, get_user_message)],
        },
        fallbacks=[CommandHandler("cancel", cancel)],
    )

    app.add_handler(admin_conv)
    
    print("stating bot...")
    app.run_polling()

if __name__ == "__main__":
    main()
