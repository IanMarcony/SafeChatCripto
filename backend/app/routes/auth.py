"""
Rotas de autenticação para Safe Chat Cripto
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from ..database import get_db
from ..schemas import UserCreate, UserResponse, UserInList
from ..services.user_service import UserService

router = APIRouter(tags=["authentication"])


@router.post("/register-or-login", response_model=UserResponse)
async def register_or_login(user_data: UserCreate, db: Session = Depends(get_db)):
    """
    Endpoint para registrar ou logar um usuário.
    Se o usuário não existir, ele é criado com novos pares de chaves RSA.
    Retorna o UUID, username e chaves públicas do usuário.
    """
    from ..crypto.rsa_operations import hex_to_base64
    
    db_user = UserService.get_user_by_username(db, username=user_data.username)
    
    if db_user:
        # Usuário existe, verifica senha
        if db_user.password != user_data.password:
            raise HTTPException(status_code=400, detail="Senha incorreta")
        
        return UserResponse(
            id=UUID(bytes=db_user.id),
            username=db_user.username,
            public_envelope_key=db_user.public_envelope_key,
            public_signature_key=db_user.public_signature_key,
            private_envelope_key=hex_to_base64(db_user.private_envelope_key),
            private_signature_key=hex_to_base64(db_user.private_signature_key)
        )
    
    # Usuário não existe, criar novo
    new_user = UserService.create_user(db=db, user_data=user_data)
    
    # Importa manager aqui para evitar dependência circular
    from ..routes.websocket import manager
    
    # Notifica todos os clientes conectados sobre novo usuário
    user_data_broadcast = {
        "id": str(UUID(bytes=new_user.id)),
        "username": new_user.username,
        "public_envelope_key": new_user.public_envelope_key,
        "public_signature_key": new_user.public_signature_key
    }
    
    broadcast_message = {
        "type": "NEW_USER_REGISTERED",
        "user": user_data_broadcast
    }
    
    await manager.broadcast(broadcast_message)
    
    return UserResponse(
        id=UUID(bytes=new_user.id),
        username=new_user.username,
        public_envelope_key=new_user.public_envelope_key,
        public_signature_key=new_user.public_signature_key,
        private_envelope_key=hex_to_base64(new_user.private_envelope_key),
        private_signature_key=hex_to_base64(new_user.private_signature_key)
    )


@router.get("/users", response_model=List[UserInList])
async def list_users(db: Session = Depends(get_db)):
    """
    Endpoint para listar todos os usuários com seus IDs, usernames e chaves públicas.
    """
    return UserService.get_all_users_for_list(db)