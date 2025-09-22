"""
Rotas de mensagens para Safe Chat Cripto
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from ..database import get_db
from ..schemas import MessageDecryptedOut
from ..services.message_service import MessageService

router = APIRouter(prefix="/messages", tags=["messages"])


@router.get("/{user1_id}/{user2_id}", response_model=List[MessageDecryptedOut])
async def get_conversation(user1_id: UUID, user2_id: UUID, db: Session = Depends(get_db)):
    """
    Endpoint para listar todas as mensagens trocadas entre dois usuários.
    As mensagens são descriptografadas usando criptografia híbrida.
    """
    return MessageService.get_messages_between_users(db, user1_id, user2_id)