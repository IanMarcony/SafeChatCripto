"""
Serviço de gerenciamento de mensagens para Safe Chat Cripto
"""

from sqlalchemy.orm import Session
from uuid import UUID
from typing import List, Tuple
from ..models import Message, User
from ..schemas import HybridEncryptedMessage, MessageDecryptedOut
from ..crypto.hybrid_service import HybridCryptoService
import uuid


class MessageService:
    """Serviço para operações de mensagens com criptografia híbrida."""
    
    @staticmethod
    def create_message(db: Session, encrypted_message: HybridEncryptedMessage) -> Message:
        """
        Cria nova mensagem no banco de dados.
        
        Args:
            db: Sessão do banco de dados
            encrypted_message: Dados da mensagem criptografada
            
        Returns:
            Message: Mensagem criada
        """
        db_message = Message(
            Ch=encrypted_message.Ch,
            Mc=encrypted_message.Mc,
            Cksi=encrypted_message.Cksi,
            nonce=encrypted_message.nonce,
            sender_id=encrypted_message.sender_id.bytes,
            recipient_id=encrypted_message.recipient_id.bytes
        )
        db.add(db_message)
        db.commit()
        db.refresh(db_message)
        return db_message
    
    @staticmethod
    def get_messages_between_users(
        db: Session, 
        user1_id: UUID, 
        user2_id: UUID
    ) -> List[MessageDecryptedOut]:
        """
        Recupera e descriptografa mensagens entre dois usuários.
        
        Args:
            db: Sessão do banco de dados
            user1_id: ID do primeiro usuário
            user2_id: ID do segundo usuário
            
        Returns:
            List[MessageDecryptedOut]: Lista de mensagens descriptografadas
        """
        # Busca mensagens entre os dois usuários
        messages = db.query(Message).filter(
            ((Message.sender_id == user1_id.bytes) & (Message.recipient_id == user2_id.bytes)) |
            ((Message.sender_id == user2_id.bytes) & (Message.recipient_id == user1_id.bytes))
        ).order_by(Message.created_at).all()
        
        decrypted_messages = []
        
        for msg in messages:
            try:
                # Recupera usuários remetente e destinatário
                sender = db.query(User).filter(User.id == msg.sender_id).first()
                recipient = db.query(User).filter(User.id == msg.recipient_id).first()
                
                if not sender or not recipient:
                    continue
                
                # Prepara dados para descriptografia
                encrypted_data = {
                    'Ch': msg.Ch,
                    'Mc': msg.Mc,
                    'Cksi': msg.Cksi,
                    'nonce': msg.nonce
                }
                
                # Descriptografa mensagem
                content, integrity_valid = HybridCryptoService.decrypt_message(
                    encrypted_data,
                    recipient.private_envelope_key,
                    sender.public_signature_key
                )
                
                # Cria objeto de saída
                decrypted_msg = MessageDecryptedOut(
                    id=UUID(bytes=msg.id),
                    content=content,
                    created_at=msg.created_at,
                    sender_id=UUID(bytes=msg.sender_id),
                    sender_username=sender.username,
                    recipient_id=UUID(bytes=msg.recipient_id),
                    recipient_username=recipient.username,
                    is_integrity_valid=integrity_valid
                )
                
                decrypted_messages.append(decrypted_msg)
                
            except Exception as e:
                print(f"Erro ao descriptografar mensagem {msg.id}: {e}")
                # Adiciona mensagem de erro se não conseguir descriptografar
                decrypted_msg = MessageDecryptedOut(
                    id=UUID(bytes=msg.id),
                    content="[Erro: Não foi possível descriptografar]",
                    created_at=msg.created_at,
                    sender_id=UUID(bytes=msg.sender_id),
                    sender_username=sender.username if sender else "Desconhecido",
                    recipient_id=UUID(bytes=msg.recipient_id),
                    recipient_username=recipient.username if recipient else "Desconhecido",
                    is_integrity_valid=False
                )
                decrypted_messages.append(decrypted_msg)
        
        return decrypted_messages