/**
 * Hook para gerenciar chaves criptográficas do usuário
 */

import { useState, useCallback } from 'react';
import { HybridCryptoService, UserKeyPairs, UserPublicKeys } from '../crypto/hybridCryptoService';
import { IUserKeys } from '../types';

export const useUserKeys = () => {
  const [userKeys, setUserKeys] = useState<UserKeyPairs | null>(null);
  const [isKeysLoaded, setIsKeysLoaded] = useState(false);

  // Carrega chaves do localStorage
  const loadKeysFromStorage = useCallback(async (userId: string) => {
    try {
      const storedKeys = localStorage.getItem(`userKeys_${userId}`);
      if (storedKeys) {
        const parsedKeys: IUserKeys = JSON.parse(storedKeys);
        
        // Importa chaves privadas do armazenamento
        const privateKeyPairs = await HybridCryptoService.importUserPrivateKeys({
          privateEnvelopeKeyB64: parsedKeys.privateEnvelopeKeyB64,
          privateSignatureKeyB64: parsedKeys.privateSignatureKeyB64
        });

        // Importa chaves públicas (para operações locais se necessário)
        const publicKeyPairs = await HybridCryptoService.importUserPublicKeys({
          publicEnvelopeKeyHex: parsedKeys.publicEnvelopeKeyHex,
          publicSignatureKeyHex: parsedKeys.publicSignatureKeyHex
        });

        // Combina chaves públicas e privadas
        const combinedKeys: UserKeyPairs = {
          envelopeKeys: {
            publicKey: publicKeyPairs.envelopeKeys.publicKey,
            privateKey: privateKeyPairs.envelopeKeys.privateKey
          },
          signatureKeys: {
            publicKey: publicKeyPairs.signatureKeys.publicKey,
            privateKey: privateKeyPairs.signatureKeys.privateKey
          }
        };

        setUserKeys(combinedKeys);
        setIsKeysLoaded(true);
        return true;
      }
    } catch (error) {
      console.error('Erro ao carregar chaves do localStorage:', error);
    }
    return false;
  }, []);

  // Gera novas chaves para o usuário
  const generateNewKeys = useCallback(async (): Promise<UserPublicKeys> => {
    try {
      // Gera novos pares de chaves
      const keyPairs = await HybridCryptoService.generateUserKeyPairs();
      
      // Exporta chaves públicas para envio ao servidor
      const publicKeys = await HybridCryptoService.exportUserPublicKeys(keyPairs);
      
      // Armazena todas as chaves no estado
      setUserKeys(keyPairs);
      setIsKeysLoaded(true);
      
      return publicKeys;
    } catch (error) {
      console.error('Erro ao gerar novas chaves:', error);
      throw error;
    }
  }, []);

  // Salva chaves no localStorage
  const saveKeysToStorage = useCallback(async (userId: string) => {
    if (!userKeys) return;

    try {
      // Exporta chaves para formato de armazenamento
      const publicKeys = await HybridCryptoService.exportUserPublicKeys(userKeys);
      const privateKeys = await HybridCryptoService.exportUserPrivateKeys(userKeys);

      const keysToStore: IUserKeys = {
        publicEnvelopeKeyHex: publicKeys.publicEnvelopeKeyHex,
        publicSignatureKeyHex: publicKeys.publicSignatureKeyHex,
        privateEnvelopeKeyB64: privateKeys.privateEnvelopeKeyB64,
        privateSignatureKeyB64: privateKeys.privateSignatureKeyB64
      };

      localStorage.setItem(`userKeys_${userId}`, JSON.stringify(keysToStore));
    } catch (error) {
      console.error('Erro ao salvar chaves no localStorage:', error);
    }
  }, [userKeys]);

  // Limpa chaves do estado e localStorage
  const clearKeys = useCallback((userId?: string) => {
    setUserKeys(null);
    setIsKeysLoaded(false);
    if (userId) {
      localStorage.removeItem(`userKeys_${userId}`);
    }
  }, []);

  // Verifica se usuário tem chaves válidas
  const hasValidKeys = useCallback((): boolean => {
    return !!(userKeys?.envelopeKeys?.privateKey && userKeys?.signatureKeys?.privateKey);
  }, [userKeys]);

  return {
    userKeys,
    isKeysLoaded,
    loadKeysFromStorage,
    generateNewKeys,
    saveKeysToStorage,
    clearKeys,
    hasValidKeys
  };
};