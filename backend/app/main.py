from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from contextlib import asynccontextmanager
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models.user import User, UserRole
from app.core.security import hash_password
from app.config import settings
from app.routers import auth, business_cases, export, field_definitions, records, users, organizations, system_logs


app = FastAPI(title="hela", description="Generic CRUD data management platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(organizations.router)
app.include_router(business_cases.router)
app.include_router(field_definitions.router)
app.include_router(records.router)
app.include_router(export.router)
app.include_router(system_logs.router)


@app.get("/health")
def health():
    return {"status": "ok"}
