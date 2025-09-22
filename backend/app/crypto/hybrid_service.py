"""
Serviço de criptografia híbrida para Safe Chat Cripto
Implementa o fluxo completo: RSA + AES + Assinatura Digital
"""

from typing import Dict, Tuple
from .rsa_operations import (
    generate_rsa_key_pair, hex_to_private_key, hex_to_public_key,
    rsa_encrypt, rsa_decrypt, rsa_sign, rsa_verify
)
from .aes_operations import generate_aes_key, aes_encrypt, aes_decrypt
from .hash_operations import sha256_hash, sha256_hash_bytes
import base64


class HybridCryptoService:
    """
    Serviço de criptografia híbrida seguindo o fluxo do diagrama:
    
    Envio (Ian -> Kirk):
    1. Hash SHA-256 da mensagem + assinatura com chave privada do Ian = Ch
    2. Criptografia AES da mensagem = Mc
    3. Criptografia RSA da chave AES com chave pública do Kirk = Cksi
    4. Envia: {Ch, Mc, Cksi}
    
    Recebimento (Kirk):
    1. Descriptografa Cksi com chave privada do Kirk = chave AES
    2. Descriptografa Mc com chave AES = mensagem original
    3. Verifica Ch com chave pública do Ian = verificação de integridade
    """
    
    @staticmethod
    def generate_user_keys() -> Dict[str, str]:
        """
        Gera pares de chaves RSA para envelope e assinatura.
        
        Returns:
            Dict com chaves públicas e privadas em hex
        """
        # Par para envelope (criptografia)
        pub_env_hex, priv_env_hex = generate_rsa_key_pair()
        
        # Par para assinatura
        pub_sig_hex, priv_sig_hex = generate_rsa_key_pair()
        
        return {
            'public_envelope_key': pub_env_hex,
            'private_envelope_key': priv_env_hex,
            'public_signature_key': pub_sig_hex,
            'private_signature_key': priv_sig_hex
        }
    
    @staticmethod
    def encrypt_message(
        message: str,
        sender_private_sig_hex: str,
        recipient_public_env_hex: str
    ) -> Dict[str, str]:
        """
        Criptografa mensagem seguindo o fluxo híbrido.
        
        Args:
            message: Mensagem em texto claro
            sender_private_sig_hex: Chave privada de assinatura do remetente
            recipient_public_env_hex: Chave pública de envelope do destinatário
            
        Returns:
            Dict com Ch, Mc, Cksi e nonce
        """
        # 1. Gera hash SHA-256 da mensagem
        message_hash_bytes = sha256_hash_bytes(message)
        
        # 2. Assina o hash com chave privada do remetente
        sender_private_key = hex_to_private_key(sender_private_sig_hex)
        signed_hash = rsa_sign(sender_private_key, message_hash_bytes)  # Ch
        
        # 3. Gera chave AES aleatória
        aes_key = generate_aes_key()
        
        # 4. Criptografa mensagem com AES
        encrypted_message, nonce = aes_encrypt(aes_key, message)  # Mc
        
        # 5. Criptografa chave AES com chave pública do destinatário
        recipient_public_key = hex_to_public_key(recipient_public_env_hex)
        encrypted_aes_key = rsa_encrypt(recipient_public_key, aes_key)  # Cksi
        
        return {
            'Ch': signed_hash,           # Hash assinado
            'Mc': encrypted_message,     # Mensagem criptografada
            'Cksi': encrypted_aes_key,   # Chave AES criptografada
            'nonce': nonce               # Nonce do AES-GCM
        }
    
    @staticmethod
    def decrypt_message(
        encrypted_data: Dict[str, str],
        recipient_private_env_hex: str,
        sender_public_sig_hex: str
    ) -> Tuple[str, bool]:
        """
        Descriptografa mensagem e verifica integridade.
        
        Args:
            encrypted_data: Dict com Ch, Mc, Cksi, nonce
            recipient_private_env_hex: Chave privada de envelope do destinatário
            sender_public_sig_hex: Chave pública de assinatura do remetente
            
        Returns:
            Tuple[str, bool]: (mensagem_descriptografada, integridade_válida)
        """
        try:
            # 1. Descriptografa chave AES com chave privada do destinatário
            recipient_private_key = hex_to_private_key(recipient_private_env_hex)
            aes_key = rsa_decrypt(recipient_private_key, encrypted_data['Cksi'])
            
            # 2. Descriptografa mensagem com chave AES
            message = aes_decrypt(aes_key, encrypted_data['Mc'], encrypted_data['nonce'])
            
            # 3. Verifica assinatura do hash
            message_hash_bytes = sha256_hash_bytes(message)
            sender_public_key = hex_to_public_key(sender_public_sig_hex)
            integrity_valid = rsa_verify(
                sender_public_key, 
                encrypted_data['Ch'], 
                message_hash_bytes
            )
            
            return message, integrity_valid
            
        except Exception as e:
            print(f"Erro ao descriptografar mensagem: {e}")
            return "", False