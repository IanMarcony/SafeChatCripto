"""
Safe Chat Cripto - Backend
Sistema de chat seguro com criptografia híbrida RSA + AES + Assinatura Digital
"""

from fastapi import FastAPI, WebSocket, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from uuid import UUID

from .database import engine, get_db, Base
from .routes.auth import router as auth_router
from .routes.messages import router as messages_router
from .routes.websocket import get_websocket_handler

# Cria as tabelas no banco de dados se elas não existirem
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Safe Chat Cripto Backend",
    description="Sistema de chat seguro com criptografia híbrida RSA + AES + Assinatura Digital"
)

# Configuração CORS: Permite todas as origens para desenvolvimento
# IMPORTANTE: Em produção, especificar origens permitidas
origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Incluir rotas (removendo prefixos já que estão definidos nos routers)
app.include_router(auth_router, prefix="")  # /auth já está definido no router
app.include_router(messages_router, prefix="")  # /messages já está definido no router

# Endpoint WebSocket
@app.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: UUID, db: Session = Depends(get_db)):
    """Endpoint WebSocket para comunicação em tempo real."""
    handler = get_websocket_handler()
    await handler(websocket, user_id, db)


# Endpoint de saúde
@app.get("/health")
async def health_check():
    """Endpoint para verificar saúde da aplicação."""
    return {"status": "healthy", "service": "Safe Chat Cripto Backend"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)