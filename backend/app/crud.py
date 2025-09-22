"""
Operações CRUD para Safe Chat Cripto - DEPRECADO
Este arquivo está sendo substituído pelos serviços em /services/
Mantido apenas para compatibilidade temporária.
"""

from uuid import UUID
from sqlalchemy.orm import Session
from sqlalchemy import or_
from . import models, schemas
from typing import List, Optional

# DEPRECADO: Use UserService.get_user_by_username
def get_user_by_username(db: Session, username: str) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.username == username).first()

# DEPRECADO: Use UserService.get_user_by_id  
def get_user_by_id(db: Session, user_id: UUID) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.id == user_id.bytes).first()

# DEPRECADO: Use UserService.get_all_users_for_list
def get_all_users_for_list(db: Session) -> List[schemas.UserInList]:
    users = db.query(models.User).all()
    return [
        schemas.UserInList(
            id=UUID(bytes=user.id),
            username=user.username,
            public_envelope_key=user.public_envelope_key or "",
            public_signature_key=user.public_signature_key or ""
        )
        for user in users
        if user.public_envelope_key and user.public_signature_key
    ]