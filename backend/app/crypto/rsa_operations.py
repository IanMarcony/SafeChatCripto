"""
Operações RSA para Safe Chat Cripto
Implementa geração de pares RSA 2048, criptografia/descriptografia e assinatura digital
"""

from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.backends import default_backend
from typing import Tuple
import base64


def generate_rsa_key_pair() -> Tuple[str, str]:
    """
    Gera um par de chaves RSA 2048 bits.
    
    Returns:
        Tuple[str, str]: (public_key_hex, private_key_hex)
    """
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
        backend=default_backend()
    )
    public_key = private_key.public_key()

    # Serializa para formato DER (binário) e depois para HEX
    private_der = private_key.private_bytes(
        encoding=serialization.Encoding.DER,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption()
    )
    private_hex = private_der.hex()

    public_der = public_key.public_bytes(
        encoding=serialization.Encoding.DER,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    )
    public_hex = public_der.hex()

    return public_hex, private_hex


def hex_to_private_key(private_key_hex: str) -> rsa.RSAPrivateKey:
    """Converte chave privada de HEX para objeto RSA."""
    private_der = bytes.fromhex(private_key_hex)
    return serialization.load_der_private_key(
        private_der, 
        password=None, 
        backend=default_backend()
    )


def hex_to_public_key(public_key_hex: str) -> rsa.RSAPublicKey:
    """Converte chave pública de HEX para objeto RSA."""
    public_der = bytes.fromhex(public_key_hex)
    return serialization.load_der_public_key(public_der, backend=default_backend())


def hex_to_base64(hex_string: str) -> str:
    """Converte string hexadecimal para base64."""
    bytes_data = bytes.fromhex(hex_string)
    return base64.b64encode(bytes_data).decode('utf-8')


def base64_to_hex(base64_string: str) -> str:
    """Converte string base64 para hexadecimal."""
    bytes_data = base64.b64decode(base64_string)
    return bytes_data.hex()


def rsa_encrypt(public_key: rsa.RSAPublicKey, data: bytes) -> str:
    """
    Criptografa dados usando chave pública RSA (OAEP).
    
    Args:
        public_key: Chave pública RSA
        data: Dados a serem criptografados
        
    Returns:
        str: Dados criptografados em base64
    """
    encrypted = public_key.encrypt(
        data,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )
    return base64.b64encode(encrypted).decode('utf-8')


def rsa_decrypt(private_key: rsa.RSAPrivateKey, encrypted_data_b64: str) -> bytes:
    """
    Descriptografa dados usando chave privada RSA (OAEP).
    
    Args:
        private_key: Chave privada RSA
        encrypted_data_b64: Dados criptografados em base64
        
    Returns:
        bytes: Dados descriptografados
    """
    encrypted_data = base64.b64decode(encrypted_data_b64)
    decrypted = private_key.decrypt(
        encrypted_data,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )
    return decrypted


def rsa_sign(private_key: rsa.RSAPrivateKey, data: bytes) -> str:
    """
    Assina dados usando chave privada RSA (PSS).
    
    Args:
        private_key: Chave privada RSA
        data: Dados a serem assinados
        
    Returns:
        str: Assinatura em base64
    """
    signature = private_key.sign(
        data,
        padding.PSS(
            mgf=padding.MGF1(hashes.SHA256()),
            salt_length=32  # Mesmo salt length do frontend
        ),
        hashes.SHA256()
    )
    return base64.b64encode(signature).decode('utf-8')


def rsa_verify(public_key: rsa.RSAPublicKey, signature_b64: str, data: bytes) -> bool:
    """
    Verifica assinatura usando chave pública RSA (PSS).
    
    Args:
        public_key: Chave pública RSA
        signature_b64: Assinatura em base64
        data: Dados originais
        
    Returns:
        bool: True se assinatura for válida
    """
    try:
        signature = base64.b64decode(signature_b64)
        public_key.verify(
            signature,
            data,
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=32  # Mesmo salt length do frontend
            ),
            hashes.SHA256()
        )
        return True
    except Exception:
        return False