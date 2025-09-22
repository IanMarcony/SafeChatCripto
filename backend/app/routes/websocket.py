"""
WebSocket para comunicação em tempo real - Safe Chat Cripto
"""

from fastapi import WebSocket, WebSocketDisconnect, Depends, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Dict, Union
import json

from ..database import get_db
from ..schemas import HybridEncryptedMessage, MessageDecryptedOut
from ..services.message_service import MessageService
from ..services.user_service import UserService
from ..crypto.hybrid_service import HybridCryptoService


class ConnectionManager:
    """Gerenciador de conexões WebSocket."""
    
    def __init__(self):
        self.active_connections: Dict[UUID, WebSocket] = {}

    async def connect(self, user_id: UUID, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[user_id] = websocket
        print(f"WebSocket conectado para o usuário {user_id}")

    def disconnect(self, user_id: UUID):
        if user_id in self.active_connections:
            del self.active_connections[user_id]
            print(f"WebSocket desconectado para o usuário {user_id}")

    async def send_personal_message(self, message: Union[str, dict], recipient_id: UUID):
        if recipient_id in self.active_connections:
            websocket = self.active_connections[recipient_id]
            if isinstance(message, dict):
                await websocket.send_text(json.dumps(message))
            else:
                await websocket.send_text(message)
        else:
            print(f"Destinatário {recipient_id} não está online.")

    async def broadcast(self, message: dict):
        message_json = json.dumps(message)
        for user_id, connection in list(self.active_connections.items()):
            try:
                await connection.send_text(message_json)
            except RuntimeError as e:
                print(f"Erro ao transmitir para {user_id}: {e}")
                self.disconnect(user_id)


manager = ConnectionManager()


def get_websocket_handler():
    """Retorna o handler do WebSocket."""
    
    async def websocket_endpoint(websocket: WebSocket, user_id: UUID, db: Session = Depends(get_db)):
        """
        Endpoint WebSocket para comunicação em tempo real com criptografia híbrida.
        """
        
        # Verifica se o usuário existe
        connecting_user = UserService.get_user_by_id(db, user_id)
        if not connecting_user:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="User not found")
            return

        await manager.connect(user_id, websocket)
        
        try:
            while True:
                data = await websocket.receive_text()
                message_data: Dict = json.loads(data)
                
                message_type = message_data.get("type")
                
                if message_type == "CHAT_MESSAGE":
                    try:
                        # Valida mensagem criptografada
                        payload = message_data.get("payload", {})
                        encrypted_message = HybridEncryptedMessage(**payload)
                        
                        # Salva mensagem no banco
                        db_message = MessageService.create_message(db, encrypted_message)
                        
                        # Recupera usuários para descriptografar
                        sender = UserService.get_user_by_id(db, encrypted_message.sender_id)
                        recipient = UserService.get_user_by_id(db, encrypted_message.recipient_id)
                        
                        if not sender or not recipient:
                            await manager.send_personal_message(
                                {"error": "Usuário remetente ou destinatário não encontrado"}, 
                                user_id
                            )
                            continue
                        
                        # Descriptografa mensagem para envio
                        encrypted_data = {
                            'Ch': encrypted_message.Ch,
                            'Mc': encrypted_message.Mc,
                            'Cksi': encrypted_message.Cksi,
                            'nonce': encrypted_message.nonce
                        }
                        
                        content, integrity_valid = HybridCryptoService.decrypt_message(
                            encrypted_data,
                            recipient.private_envelope_key,
                            sender.public_signature_key
                        )
                        
                        # Prepara mensagem para broadcast
                        message_to_send = {
                            "id": str(UUID(bytes=db_message.id)),
                            "content": content,
                            "created_at": db_message.created_at.isoformat(),
                            "sender_id": str(UUID(bytes=db_message.sender_id)),
                            "sender_username": sender.username,
                            "recipient_id": str(UUID(bytes=db_message.recipient_id)),
                            "recipient_username": recipient.username,
                            "is_integrity_valid": integrity_valid
                        }
                        
                        chat_broadcast = {
                            "type": "CHAT_MESSAGE",
                            "payload": message_to_send
                        }

                        # Envia para remetente e destinatário
                        await manager.send_personal_message(chat_broadcast, user_id)
                        if encrypted_message.sender_id != encrypted_message.recipient_id:
                            await manager.send_personal_message(chat_broadcast, encrypted_message.recipient_id)
                    
                    except Exception as e:
                        print(f"Erro ao processar mensagem: {e}")
                        await manager.send_personal_message(
                            {"error": f"Erro ao processar mensagem: {e}"}, 
                            user_id
                        )
                
                else:
                    await manager.send_personal_message(
                        {"error": f"Tipo de mensagem desconhecido: {message_type}"}, 
                        user_id
                    )

        except WebSocketDisconnect:
            manager.disconnect(user_id)
        except Exception as e:
            print(f"WebSocket error for user {user_id}: {e}")
            manager.disconnect(user_id)
    
    return websocket_endpoint