from pydantic import BaseModel, Field
from datetime import datetime
from uuid import UUID
from typing import Optional, List, Dict

# Esquema para criação de usuário (entrada na API)
class UserCreate(BaseModel):
    username: str
    password: str

# Esquema para dados de usuário (saída da API)
class UserResponse(BaseModel):
    id: UUID
    username: str
    public_envelope_key: Optional[str] = None  # Chave pública para envelope (HEX)
    public_signature_key: Optional[str] = None # Chave pública para assinatura (HEX)
    private_envelope_key: Optional[str] = None  # Chave privada para envelope (base64)
    private_signature_key: Optional[str] = None # Chave privada para assinatura (base64)

    class Config:
        from_attributes = True

# Esquema para componentes de mensagem criptografada híbrida
class HybridEncryptedMessage(BaseModel):
    Ch: str        # Hash assinado
    Mc: str        # Mensagem criptografada com AES  
    Cksi: str      # Chave AES criptografada com RSA
    nonce: str     # Nonce do AES-GCM
    sender_id: UUID
    recipient_id: UUID

# Esquema para mensagem descriptografada (saída)
class MessageDecryptedOut(BaseModel):
    id: UUID
    content: str            # Conteúdo da mensagem já descriptografado
    created_at: datetime
    sender_id: UUID
    sender_username: str    # Nome do remetente
    recipient_id: UUID
    recipient_username: str # Nome do destinatário
    is_integrity_valid: bool # Indica se a assinatura é válida

    class Config:
        from_attributes = True

# Esquema para listar todos os usuários (para a lista de contatos no frontend)
class UserInList(BaseModel):
    id: UUID
    username: str
    public_envelope_key: str   # Chave pública para envelope (HEX)
    public_signature_key: str  # Chave pública para assinatura (HEX)

    class Config:
        from_attributes = True