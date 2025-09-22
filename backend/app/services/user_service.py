"""
Serviço de gerenciamento de usuários para Safe Chat Cripto
"""

from sqlalchemy.orm import Session
from uuid import UUID
from typing import List, Optional
from ..models import User
from ..schemas import UserCreate, UserResponse, UserInList
from ..crypto.hybrid_service import HybridCryptoService


class UserService:
    """Serviço para operações de usuários."""
    
    @staticmethod
    def get_user_by_username(db: Session, username: str) -> Optional[User]:
        """Busca usuário por nome de usuário."""
        return db.query(User).filter(User.username == username).first()
    
    @staticmethod
    def get_user_by_id(db: Session, user_id: UUID) -> Optional[User]:
        """Busca usuário por ID."""
        return db.query(User).filter(User.id == user_id.bytes).first()
    
    @staticmethod
    def create_user(db: Session, user_data: UserCreate) -> User:
        """
        Cria novo usuário com chaves RSA.
        
        Args:
            db: Sessão do banco de dados
            user_data: Dados do usuário
            
        Returns:
            User: Usuário criado
        """
        # Gera chaves RSA para o usuário
        keys = HybridCryptoService.generate_user_keys()
        
        db_user = User(
            username=user_data.username,
            password=user_data.password,  # Em produção, usar hash
            public_envelope_key=keys['public_envelope_key'],
            private_envelope_key=keys['private_envelope_key'],
            public_signature_key=keys['public_signature_key'],
            private_signature_key=keys['private_signature_key']
        )
        
        db.add(db_user)
        db.commit()
        db.refresh(db_user)
        return db_user
    
    @staticmethod
    def get_all_users_for_list(db: Session) -> List[UserInList]:
        """Retorna lista de todos os usuários com chaves públicas."""
        users = db.query(User).all()
        return [
            UserInList(
                id=UUID(bytes=user.id),
                username=user.username,
                public_envelope_key=user.public_envelope_key,
                public_signature_key=user.public_signature_key
            )
            for user in users
            if user.public_envelope_key and user.public_signature_key
        ]