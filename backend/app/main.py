from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import settings
from app.routers import auth, business_cases, export, field_definitions, records, users, organizations, system_logs
from app.limiter import limiter


app = FastAPI(title="Saga", description="Generic CRUD data management platform")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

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
