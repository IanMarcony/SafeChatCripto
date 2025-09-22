"""
Operações de hash SHA-256 para Safe Chat Cripto
"""

import hashlib


def sha256_hash(data: str) -> str:
    """
    Gera hash SHA-256 de uma string.
    
    Args:
        data: Texto a ser hasheado
        
    Returns:
        str: Hash SHA-256 em hexadecimal
    """
    return hashlib.sha256(data.encode('utf-8')).hexdigest()


def sha256_hash_bytes(data: str) -> bytes:
    """
    Gera hash SHA-256 de uma string e retorna como bytes.
    
    Args:
        data: Texto a ser hasheado
        
    Returns:
        bytes: Hash SHA-256 como bytes
    """
    return hashlib.sha256(data.encode('utf-8')).digest()