import uuid
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, LargeBinary
from sqlalchemy.dialects.sqlite import BLOB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(BLOB(16), primary_key=True, default=lambda: uuid.uuid4().bytes)
    username = Column(String, unique=True, index=True, nullable=False)
    password = Column(String, nullable=False) # Lembre-se: HASHEAR SENHAS em produção!
    
    # Chaves RSA para criptografia híbrida (formato HEX)
    public_envelope_key = Column(Text, nullable=True)   # Chave pública para envelope (criptografia)
    private_envelope_key = Column(Text, nullable=True)  # Chave privada para envelope (descriptografia)
    public_signature_key = Column(Text, nullable=True)  # Chave pública para assinatura (verificação)
    private_signature_key = Column(Text, nullable=True) # Chave privada para assinatura (assinar)

    # Relação para mensagens enviadas por este usuário
    sent_messages = relationship("Message", foreign_keys="Message.sender_id", back_populates="sender")
    # Relação para mensagens recebidas por este usuário
    received_messages = relationship("Message", foreign_keys="Message.recipient_id", back_populates="recipient")


class Message(Base):
    __tablename__ = "messages"

    id = Column(BLOB(16), primary_key=True, default=lambda: uuid.uuid4().bytes)
    
    # Componentes da criptografia híbrida
    Ch = Column(Text, nullable=False)      # Hash assinado (signed hash)
    Mc = Column(Text, nullable=False)      # Mensagem criptografada com AES
    Cksi = Column(Text, nullable=False)    # Chave AES criptografada com RSA
    nonce = Column(String, nullable=False) # Nonce do AES-GCM
    
    created_at = Column(DateTime, default=func.now())
    
    # ID do remetente (para identificar quem enviou)
    sender_id = Column(BLOB(16), ForeignKey("users.id"), nullable=False)
    sender = relationship("User", foreign_keys=[sender_id], back_populates="sent_messages")

    # ID do destinatário (para identificar quem deve receber a mensagem)
    recipient_id = Column(BLOB(16), ForeignKey("users.id"), nullable=False)
    recipient = relationship("User", foreign_keys=[recipient_id], back_populates="received_messages")