/**
 * Tipos para Safe Chat Cripto (Frontend)
 */

// --- Tipos de usuário ---
export interface IUser {
  id: string;
  username: string;
  public_envelope_key: string;   // HEX (snake_case do backend)
  public_signature_key: string;  // HEX (snake_case do backend)
}

export interface IUserWithKeys extends IUser {
  envelopePublicKey?: CryptoKey;
  signaturePublicKey?: CryptoKey;
}

// --- Tipos de mensagem ---
export interface IMessageDisplay {
  id: string;
  content: string;
  created_at: string;
  sender_id: string;
  sender_username: string;
  recipient_id: string;
  recipient_username: string;
  is_integrity_valid: boolean;
}

export interface IHybridEncryptedMessage {
  Ch: string;       // Hash assinado
  Mc: string;       // Mensagem criptografada com AES
  Cksi: string;     // Chave AES criptografada com RSA
  nonce: string;    // Nonce do AES-GCM
  sender_id: string;
  recipient_id: string;
}

// --- Tipos de WebSocket ---
export interface IWebSocketMessage {
  type: "CHAT_MESSAGE" | "NEW_USER_REGISTERED" | "ERROR";
  payload?: any;
  user?: IUser;
  error?: string;
}

// --- Tipos de resposta da API ---
export interface IUserResponse {
  id: string;
  username: string;
  public_envelope_key: string;
  public_signature_key: string;
}

// --- Tipos de chaves do usuário ---
export interface IUserKeys {
  publicEnvelopeKeyHex: string;
  publicSignatureKeyHex: string;
  privateEnvelopeKeyB64: string;
  privateSignatureKeyB64: string;
}