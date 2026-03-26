"""
UrDoc - AI-Powered Medical Diagnostic System
Main FastAPI Application Entry Point
"""

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from dotenv import load_dotenv

from routes.analyze import router as analyze_router
from routes.health  import router as health_router
from routes.auth    import router as auth_router

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("UrDoc Backend Starting...")
    os.makedirs(os.getenv("UPLOAD_DIR", "./temp_uploads"), exist_ok=True)
    os.makedirs("./vector_store", exist_ok=True)
    os.makedirs("./datasets", exist_ok=True)
    os.makedirs("./models_weights", exist_ok=True)
    
    # Check ML deps gracefully
    try:
        import torch
        print("Torch ready.")
    except ImportError:
        print("Warning: 'torch' not found. AI image pipelines will fail gracefully.")
        
    print("UrDoc Backend Ready - http://localhost:8000")
    yield
    print("UrDoc Backend Shutting Down...")


app = FastAPI(
    title="UrDoc API",
    description="AI-Powered Multi-Modal Medical Diagnostic System",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    # Allow wildcard for local dev and vite proxying
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router,  prefix="/api", tags=["Health"])
app.include_router(auth_router,    prefix="/api", tags=["Auth"])
app.include_router(analyze_router, prefix="/api", tags=["Analysis"])


@app.get("/")
async def root():
    return {"message": "UrDoc API v2.0.0", "status": "running", "docs": "/docs"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=os.getenv("HOST", "0.0.0.0"),
        port=int(os.getenv("PORT", 8000)),
        reload=True,
    )
