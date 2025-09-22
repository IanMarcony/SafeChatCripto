"""
Operações AES para Safe Chat Cripto
Implementa criptografia/descriptografia AES 128 em modo GCM
"""

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.backends import default_backend
import base64
import secrets
from typing import Tuple


def generate_aes_key() -> bytes:
    """
    Gera uma chave AES 128 bits aleatória.
    
    Returns:
        bytes: Chave AES de 16 bytes
    """
    return secrets.token_bytes(16)  # 128 bits = 16 bytes


def aes_encrypt(key: bytes, plaintext: str) -> Tuple[str, str]:
    """
    Criptografa texto usando AES 128 em modo GCM.
    
    Args:
        key: Chave AES de 16 bytes
        plaintext: Texto a ser criptografado
        
    Returns:
        Tuple[str, str]: (ciphertext_b64, nonce_b64)
    """
    # Gera nonce aleatório de 12 bytes para GCM
    nonce = secrets.token_bytes(12)
    
    # Criptografa usando AES-GCM
    cipher = Cipher(
        algorithms.AES(key),
        modes.GCM(nonce),
        backend=default_backend()
    )
    encryptor = cipher.encryptor()
    
    # Converte texto para bytes
    plaintext_bytes = plaintext.encode('utf-8')
    
    # Criptografa
    ciphertext = encryptor.update(plaintext_bytes) + encryptor.finalize()
    
    # Adiciona tag de autenticação ao final
    ciphertext_with_tag = ciphertext + encryptor.tag
    
    # Retorna em base64
    return (
        base64.b64encode(ciphertext_with_tag).decode('utf-8'),
        base64.b64encode(nonce).decode('utf-8')
    )


def aes_decrypt(key: bytes, ciphertext_b64: str, nonce_b64: str) -> str:
    """
    Descriptografa texto usando AES 128 em modo GCM.
    
    Args:
        key: Chave AES de 16 bytes
        ciphertext_b64: Texto criptografado em base64
        nonce_b64: Nonce em base64
        
    Returns:
        str: Texto descriptografado
    """
    # Decodifica de base64
    ciphertext_with_tag = base64.b64decode(ciphertext_b64)
    nonce = base64.b64decode(nonce_b64)
    
    # Separa ciphertext e tag (tag são os últimos 16 bytes)
    ciphertext = ciphertext_with_tag[:-16]
    tag = ciphertext_with_tag[-16:]
    
    # Descriptografa usando AES-GCM
    cipher = Cipher(
        algorithms.AES(key),
        modes.GCM(nonce, tag),
        backend=default_backend()
    )
    decryptor = cipher.decryptor()
    
    # Descriptografa
    plaintext_bytes = decryptor.update(ciphertext) + decryptor.finalize()
    
    # Converte bytes para string
    return plaintext_bytes.decode('utf-8')