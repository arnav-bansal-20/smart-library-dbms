from typing import List, Optional
from urllib.parse import quote_plus
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart Library Management System"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"

    # MySQL (loaded from .env; no hardcoded production passwords)
    MYSQL_HOST: str = "localhost"
    MYSQL_PORT: int = 3306
    MYSQL_USER: str = Field(..., description="MySQL username from .env")
    MYSQL_PASSWORD: str = Field(..., description="MySQL password from .env")
    MYSQL_DATABASE: str = "smart_library_db"
    MYSQL_SSL_CA: Optional[str] = None

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        encoded_pw = quote_plus(self.MYSQL_PASSWORD)
        return (
            f"mysql+pymysql://{self.MYSQL_USER}:{encoded_pw}"
            f"@{self.MYSQL_HOST}:{self.MYSQL_PORT}/{self.MYSQL_DATABASE}?charset=utf8mb4"
        )

    # MongoDB (loaded from .env)
    MONGODB_URI: str = Field(..., description="MongoDB connection URI from .env")
    MONGODB_DATABASE: str = "smart_library_nosql"

    # JWT Security (loaded from .env)
    JWT_SECRET_KEY: str = Field(..., min_length=16, description="JWT signing key from .env")
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 120  # 2-hour token lifetime

    # CORS (strictly restricted to configured origins)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    # Business Rules
    MAX_ACTIVE_LOANS_PER_MEMBER: int = 3
    LOAN_DURATION_DAYS: int = 14
    FINE_RATE_PER_DAY: float = 2.00

    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
