from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import auth, books, loans, fines, reviews, admin, nlp, reservations

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="""
    ## College DBMS Lab Project: Smart Library Management System
    
    A hybrid database architecture integrating:
    - **MySQL 8.0**: Normalized 3NF transactional core (ACID loans, fine ledger, triggers, procedures, views)
    - **MongoDB 7.0**: Flexible document layer for full-text reviews, search logs, and NLP metadata
    - **NLP Module**: TF-IDF semantic search, VADER review sentiment scoring, and borrower recommendations
    """,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Setup (strictly limited to configured origins, no wildcard '*')
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Register Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(books.router, prefix=settings.API_V1_STR)
app.include_router(loans.router, prefix=settings.API_V1_STR)
app.include_router(fines.router, prefix=settings.API_V1_STR)
app.include_router(reviews.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(nlp.router, prefix=settings.API_V1_STR)
app.include_router(reservations.router, prefix=settings.API_V1_STR)

@app.get("/", tags=["Health"])
def root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "docs_url": "/docs",
        "version": settings.VERSION
    }

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}
