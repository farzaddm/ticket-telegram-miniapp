from sqlalchemy import (
    Column, String, Integer, DateTime, Enum, ForeignKey,
    func, create_engine, select
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship, declarative_base, sessionmaker
import enum
import uuid
from dotenv import load_dotenv
import os
from datetime import datetime
import random
import string


load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")

Base = declarative_base()
engine = create_engine(DATABASE_URL, echo=False, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class currencyType(str, enum.Enum):
    STARS = "stars"
    TON = "ton"


class ticketStatus(str, enum.Enum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUNDED = "refunded"

class tournamentStatus(str, enum.Enum):
    ACTIVE = "active"
    FINISHED = "finished"


class User(Base):
    __tablename__ = "user"

    telegramId = Column(String, primary_key=True)
    firstName = Column(String, nullable=False)
    lastName = Column(String, nullable=True)
    username = Column(String)
    yellowTickets = Column(Integer, default=0)
    totalTicketsBought = Column(Integer, default=0)
    refralCode = Column(String, unique=True, nullable=False)
    referralsCount = Column(Integer, default=0)

    tickets = relationship("Purchase", back_populates="user")
    
    def __repr__(self):
        return f"<User(telegramId={self.telegramId}, yellowTickets={self.yellowTickets}, referralsCount={self.referralsCount})>"


class Tournament(Base):
    __tablename__ = "tournament"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    startDate = Column(DateTime, nullable=False)
    status = Column(Enum(tournamentStatus, 
                        name="tournament_status_enum",
                        values_callable=lambda x: [e.value for e in x],
                        native_enum=True,), 
                    default=tournamentStatus.ACTIVE.value, 
                    nullable=False)
    totalTickets = Column(Integer, default=2500)
    ticketsSold = Column(Integer, default=0)
    ton = Column(Integer, default=1)
    star = Column(Integer, default=222)

    purchases = relationship("Purchase", back_populates="tournament")
    
    def __repr__(self):
        return f"<Tournament(id={self.id}, totalTickets={self.totalTickets}, ticketsSold={self.ticketsSold})>"


class Purchase(Base):
    __tablename__ = "purchase"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, ForeignKey("user.telegramId"), nullable=False)
    tournament_id = Column(UUID(as_uuid=True), ForeignKey("tournament.id"), nullable=False)
    currency = Column(Enum(currencyType), nullable=False)
    status = Column(Enum(ticketStatus), default=ticketStatus.PENDING.value, nullable=False)
    createdAt = Column(DateTime(timezone=True), server_default=func.now())
    ticketCount = Column(Integer, default=1)

    user = relationship("User", back_populates="tickets")
    tournament = relationship("Tournament", back_populates="purchases")
    
    def __repr__(self):
        return f"<Purchase(id={self.id}, currency={self.currency}, status={self.status}, ticketCount={self.ticketCount})>"


def get_user_info(page: int = 1, page_size: int = 10, descending: bool = True):
    db = SessionLocal()
    try:
        order = User.yellowTickets.desc() if descending else User.yellowTickets.asc()
        stmt = (
            select(User)
            .order_by(order)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )

        result = db.scalars(stmt).all()

        for user in result:
            print(
                f"TelegramId: {user.telegramId}, "
                f"Username: {user.username}, "
                f"YellowTickets: {user.yellowTickets}"
            )

        return result
    finally:
        db.close()

def generate_ref_code(length=12):
    # generate base36 (letters + digits) like JS
    chars = String.ascii_lowercase + string.digits
    return ''.join(random.choice(chars) for _ in range(length))

def addBlackTicket(refralCode: str, invited_tel_id: str, username: str, lastname: str, firstname: str) -> bool:
    db = SessionLocal()
    try:
        invited_user = db.get(User, invited_tel_id)
        if not invited_user:
            # create new user if not exists
            new_user = User(
                telegramId=invited_tel_id,
                firstName=firstname,
                lastName=lastname,
                username=username,
                refralCode=generate_ref_code()
            )
            db.add(new_user)
            db.commit()
            
            # add the refrals count
            stmt = select(User).where(User.refralCode == refralCode)
            user = db.scalars(stmt).first()
            if user:
                user.referralsCount += 1
                db.commit()
                return True
            else:
                return False
    except Exception as e:
        db.rollback()
        print("error: ",e)
        return False
    finally:
        db.close()

def create_tournament_in_db(tickets: int, ton: int, star: int) -> tuple[bool, str]:
    db = SessionLocal()
    try:
        stmt = select(Tournament).where(Tournament.status == tournamentStatus.ACTIVE.value)
        active_tournament = db.scalars(stmt).first()
        
        if active_tournament:
            return "⚠️ You cannot have two active tournaments.\nA tournament is already active."

        new_tournament = Tournament(
            startDate=datetime.utcnow(),
            status=tournamentStatus.ACTIVE.value,
            totalTickets=tickets,
            ticketsSold=0,
            ton=ton,
            star=star
        )
        db.add(new_tournament)
        db.commit()
        return f"🏆 Tournament started with {tickets} tickets, TON={ton}, Star={star}."
    except Exception as e:
        db.rollback()
        print("error: ",e)
        return f"❌ Error creating tournament: {e}"
    finally:
        db.close()


