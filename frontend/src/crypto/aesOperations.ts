/**
 * Operações AES para Safe Chat Cripto (Frontend)
 * Implementa criptografia/descriptografia AES 128 em modo GCM
 */

import { arrayBufferToBase64, base64ToArrayBuffer } from './rsaOperations';

// --- Geração de chave AES ---
export const generateAESKey = (): Promise<CryptoKey> =>
  window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 128 },
    true,
    ["encrypt", "decrypt"]
  );

// --- Exportação/Importação de chave AES ---
export const exportAESKey = (key: CryptoKey): Promise<ArrayBuffer> =>
  window.crypto.subtle.exportKey("raw", key);

export const importAESKey = (keyData: ArrayBuffer): Promise<CryptoKey> =>
  window.crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "AES-GCM" },
    true,
    ["encrypt", "decrypt"]
  );

// --- Operações de criptografia AES ---
export interface AESEncryptResult {
  ciphertext: string; // Base64
  nonce: string;      // Base64
}

export const aesEncrypt = async (key: CryptoKey, plaintext: string): Promise<AESEncryptResult> => {
  // Gera nonce aleatório de 12 bytes para GCM
  const nonce = window.crypto.getRandomValues(new Uint8Array(12));
  
  // Converte texto para bytes
  const plaintextBytes = new TextEncoder().encode(plaintext);
  
  // Criptografa usando AES-GCM
  const ciphertext = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: nonce,
    },
    key,
    plaintextBytes
  );
  
  return {
    ciphertext: arrayBufferToBase64(ciphertext),
    nonce: arrayBufferToBase64(nonce.buffer)
  };
};

export const aesDecrypt = async (
  key: CryptoKey, 
  ciphertextB64: string, 
  nonceB64: string
): Promise<string> => {
  const ciphertext = base64ToArrayBuffer(ciphertextB64);
  const nonce = new Uint8Array(base64ToArrayBuffer(nonceB64));
  
  // Descriptografa usando AES-GCM
  const plaintext = await window.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: nonce,
    },
    key,
    ciphertext
  );
  
  // Converte bytes para string
  return new TextDecoder().decode(plaintext);
};