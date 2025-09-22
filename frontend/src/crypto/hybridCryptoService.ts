/**
 * Serviço de criptografia híbrida para Safe Chat Cripto (Frontend)
 * Implementa o fluxo completo seguindo o diagrama:
 * 
 * Envio (Ian -> Kirk):
 * 1. Hash SHA-256 da mensagem + assinatura com chave privada do Ian = Ch
 * 2. Criptografia AES da mensagem = Mc  
 * 3. Criptografia RSA da chave AES com chave pública do Kirk = Cksi
 * 4. Envia: {Ch, Mc, Cksi, nonce}
 * 
 * Recebimento (Kirk):
 * 1. Descriptografa Cksi com chave privada do Kirk = chave AES
 * 2. Descriptografa Mc com chave AES = mensagem original
 * 3. Verifica Ch com chave pública do Ian = verificação de integridade
 */

import {
  generateRSAKeyPair,
  generateRSASignatureKeyPair,
  exportPublicKeyToHex,
  exportPrivateKeyToBase64,
  importPublicKeyFromHex,
  importPrivateKeyFromBase64,
  rsaEncrypt,
  rsaDecrypt,
  rsaSign,
  rsaVerify,
  RSAKeyPair
} from './rsaOperations';

import {
  generateAESKey,
  exportAESKey,
  importAESKey,
  aesEncrypt,
  aesDecrypt
} from './aesOperations';

import { sha256Hash } from './hashOperations';

// --- Interfaces ---
export interface UserKeyPairs {
  envelopeKeys: RSAKeyPair;
  signatureKeys: RSAKeyPair;
}

export interface UserPublicKeys {
  publicEnvelopeKeyHex: string;
  publicSignatureKeyHex: string;
}

export interface UserPrivateKeys {
  privateEnvelopeKeyB64: string;
  privateSignatureKeyB64: string;
}

export interface HybridEncryptedMessage {
  Ch: string;    // Hash assinado (base64)
  Mc: string;    // Mensagem criptografada com AES (base64)
  Cksi: string;  // Chave AES criptografada com RSA (base64)
  nonce: string; // Nonce do AES-GCM (base64)
}

// --- Serviço principal ---
export class HybridCryptoService {
  
  /**
   * Gera novos pares de chaves RSA para um usuário
   */
  static async generateUserKeyPairs(): Promise<UserKeyPairs> {
    const envelopeKeys = await generateRSAKeyPair();
    const signatureKeys = await generateRSASignatureKeyPair();
    
    return {
      envelopeKeys,
      signatureKeys
    };
  }

  /**
   * Exporta chaves públicas para formato de transporte (HEX)
   */
  static async exportUserPublicKeys(keyPairs: UserKeyPairs): Promise<UserPublicKeys> {
    return {
      publicEnvelopeKeyHex: await exportPublicKeyToHex(keyPairs.envelopeKeys.publicKey),
      publicSignatureKeyHex: await exportPublicKeyToHex(keyPairs.signatureKeys.publicKey)
    };
  }

  /**
   * Exporta chaves privadas para armazenamento local (Base64)
   */
  static async exportUserPrivateKeys(keyPairs: UserKeyPairs): Promise<UserPrivateKeys> {
    return {
      privateEnvelopeKeyB64: await exportPrivateKeyToBase64(keyPairs.envelopeKeys.privateKey),
      privateSignatureKeyB64: await exportPrivateKeyToBase64(keyPairs.signatureKeys.privateKey)
    };
  }

  /**
   * Importa chaves públicas de outro usuário
   */
  static async importUserPublicKeys(publicKeys: UserPublicKeys): Promise<UserKeyPairs> {
    const envelopePublicKey = await importPublicKeyFromHex(
      publicKeys.publicEnvelopeKeyHex, 
      "RSA-OAEP", 
      ["encrypt"]
    );
    
    const signaturePublicKey = await importPublicKeyFromHex(
      publicKeys.publicSignatureKeyHex, 
      "RSA-PSS", 
      ["verify"]
    );

    return {
      envelopeKeys: { publicKey: envelopePublicKey, privateKey: null as any },
      signatureKeys: { publicKey: signaturePublicKey, privateKey: null as any }
    };
  }

  /**
   * Importa chaves privadas do armazenamento local
   */
  static async importUserPrivateKeys(privateKeys: UserPrivateKeys): Promise<UserKeyPairs> {
    const envelopePrivateKey = await importPrivateKeyFromBase64(
      privateKeys.privateEnvelopeKeyB64, 
      "RSA-OAEP", 
      ["decrypt"]
    );
    
    const signaturePrivateKey = await importPrivateKeyFromBase64(
      privateKeys.privateSignatureKeyB64, 
      "RSA-PSS", 
      ["sign"]
    );

    return {
      envelopeKeys: { publicKey: null as any, privateKey: envelopePrivateKey },
      signatureKeys: { publicKey: null as any, privateKey: signaturePrivateKey }
    };
  }

  /**
   * Criptografa mensagem seguindo o fluxo híbrido
   * Ian envia mensagem para Kirk
   */
  static async encryptMessage(
    message: string,
    senderSignaturePrivateKey: CryptoKey,
    recipientEnvelopePublicKey: CryptoKey
  ): Promise<HybridEncryptedMessage> {
    
    // 1. Gera hash SHA-256 da mensagem
    const messageHashBuffer = await sha256Hash(message);
    
    // 2. Assina o hash com chave privada do remetente (Ian)
    const signedHash = await rsaSign(senderSignaturePrivateKey, messageHashBuffer); // Ch
    
    // 3. Gera chave AES aleatória
    const aesKey = await generateAESKey();
    
    // 4. Criptografa mensagem com AES
    const aesResult = await aesEncrypt(aesKey, message); // Mc + nonce
    
    // 5. Criptografa chave AES com chave pública do destinatário (Kirk)
    const aesKeyRaw = await exportAESKey(aesKey);
    const encryptedAESKey = await rsaEncrypt(recipientEnvelopePublicKey, aesKeyRaw); // Cksi
    
    return {
      Ch: signedHash,
      Mc: aesResult.ciphertext,
      Cksi: encryptedAESKey,
      nonce: aesResult.nonce
    };
  }

  /**
   * Descriptografa mensagem e verifica integridade
   * Kirk recebe mensagem de Ian
   */
  static async decryptMessage(
    encryptedMessage: HybridEncryptedMessage,
    recipientEnvelopePrivateKey: CryptoKey,
    senderSignaturePublicKey: CryptoKey
  ): Promise<{ message: string; isIntegrityValid: boolean }> {
    
    try {
      // 1. Descriptografa chave AES com chave privada do destinatário (Kirk)
      const aesKeyRaw = await rsaDecrypt(recipientEnvelopePrivateKey, encryptedMessage.Cksi);
      const aesKey = await importAESKey(aesKeyRaw);
      
      // 2. Descriptografa mensagem com chave AES
      const message = await aesDecrypt(aesKey, encryptedMessage.Mc, encryptedMessage.nonce);
      
      // 3. Verifica assinatura do hash com chave pública do remetente (Ian)
      const messageHashBuffer = await sha256Hash(message);
      const isIntegrityValid = await rsaVerify(
        senderSignaturePublicKey, 
        encryptedMessage.Ch, 
        messageHashBuffer
      );
      
      return {
        message,
        isIntegrityValid
      };
      
    } catch (error) {
      console.error("Erro ao descriptografar mensagem:", error);
      return {
        message: "",
        isIntegrityValid: false
      };
    }
  }
}