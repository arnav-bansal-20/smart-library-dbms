from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from pymongo import MongoClient
import logging
from app.config import settings

logger = logging.getLogger(__name__)

# Optional TLS/SSL configuration for production MySQL
connect_args = {}
if settings.MYSQL_SSL_CA:
    connect_args["ssl"] = {"ca": settings.MYSQL_SSL_CA}

# SQLAlchemy MySQL Connection Setup
engine = create_engine(
    settings.SQLALCHEMY_DATABASE_URI,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# MongoDB Client Setup
mongo_client = MongoClient(
    settings.MONGODB_URI,
    serverSelectionTimeoutMS=5000
)
mongo_db = mongo_client[settings.MONGODB_DATABASE]


def get_db():
    """SQLAlchemy Session generator for FastAPI dependency injection."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_mongo_db():
    """MongoDB database instance generator for FastAPI dependency injection."""
    return mongo_db
