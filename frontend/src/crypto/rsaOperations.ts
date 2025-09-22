/**
 * Operações RSA para Safe Chat Cripto (Frontend)
 * Implementa geração, importação/exportação e operações com chaves RSA
 */

// Tipos de chaves RSA
export interface RSAKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

// --- Helpers de conversão ---
export const arrayBufferToBase64 = (buffer: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)));

export const base64ToArrayBuffer = (b64: string): ArrayBuffer => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
};

export const hexToArrayBuffer = (hex: string): ArrayBuffer => {
  if (!hex) {
    throw new Error("HEX string is null or undefined");
  }
  if (typeof hex !== 'string') {
    throw new Error(`HEX must be string, got ${typeof hex}`);
  }
  if (hex.length % 2 !== 0) throw new Error("HEX inválido (comprimento ímpar)");
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  return bytes.buffer;
};

export const arrayBufferToHex = (buf: ArrayBuffer): string =>
  Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");

// --- Geração de chaves RSA ---
export const generateRSAKeyPair = (): Promise<RSAKeyPair> =>
  window.crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );

export const generateRSASignatureKeyPair = (): Promise<RSAKeyPair> =>
  window.crypto.subtle.generateKey(
    {
      name: "RSA-PSS",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );

// --- Exportação/Importação de chaves ---
export const exportPublicKeyToHex = async (publicKey: CryptoKey): Promise<string> => {
  const spki = await window.crypto.subtle.exportKey("spki", publicKey);
  return arrayBufferToHex(spki);
};

export const exportPrivateKeyToBase64 = async (privateKey: CryptoKey): Promise<string> => {
  const pkcs8 = await window.crypto.subtle.exportKey("pkcs8", privateKey);
  return arrayBufferToBase64(pkcs8);
};

export const importPublicKeyFromHex = (
  hex: string,
  algorithm: "RSA-OAEP" | "RSA-PSS",
  keyUsages: KeyUsage[]
): Promise<CryptoKey> =>
  window.crypto.subtle.importKey(
    "spki",
    hexToArrayBuffer(hex),
    { 
      name: algorithm, 
      hash: "SHA-256" 
    },
    true,
    keyUsages
  );

export const importPrivateKeyFromBase64 = (
  b64: string,
  algorithm: "RSA-OAEP" | "RSA-PSS",
  keyUsages: KeyUsage[]
): Promise<CryptoKey> =>
  window.crypto.subtle.importKey(
    "pkcs8",
    base64ToArrayBuffer(b64),
    { 
      name: algorithm, 
      hash: "SHA-256" 
    },
    true,
    keyUsages
  );

// --- Operações de criptografia RSA ---
export const rsaEncrypt = async (publicKey: CryptoKey, data: ArrayBuffer): Promise<string> => {
  const encrypted = await window.crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    data
  );
  return arrayBufferToBase64(encrypted);
};

export const rsaDecrypt = async (privateKey: CryptoKey, encryptedDataB64: string): Promise<ArrayBuffer> => {
  const encryptedData = base64ToArrayBuffer(encryptedDataB64);
  return window.crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    privateKey,
    encryptedData
  );
};

// --- Operações de assinatura RSA ---
export const rsaSign = async (privateKey: CryptoKey, data: ArrayBuffer): Promise<string> => {
  const signature = await window.crypto.subtle.sign(
    {
      name: "RSA-PSS",
      saltLength: 32,
    },
    privateKey,
    data
  );
  return arrayBufferToBase64(signature);
};

export const rsaVerify = async (
  publicKey: CryptoKey, 
  signatureB64: string, 
  data: ArrayBuffer
): Promise<boolean> => {
  try {
    const signature = base64ToArrayBuffer(signatureB64);
    return await window.crypto.subtle.verify(
      {
        name: "RSA-PSS",
        saltLength: 32,
      },
      publicKey,
      signature,
      data
    );
  } catch {
    return false;
  }
};