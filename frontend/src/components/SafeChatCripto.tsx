/**
 * Componente principal do Safe Chat Cripto
 * Implementa criptografia híbrida RSA + AES + Assinatura Digital
 */

import React, { useCallback, useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import ReconnectingWebSocket from 'reconnecting-websocket';

import { 
  Container, 
  SectionLogon, 
  Button, 
  Input, 
  SectionLogged, 
  ChatArea, 
  ChatCard, 
  SectionChat, 
  TextAreaChat, 
  ChatUser, 
  ContainerChat, 
  SectionChatList, 
  UserListArea, 
  UserCard 
} from '../page/MainChat/styles';

import api from '../services/api';
import { useUserKeys } from '../hooks/useUserKeys';
import { HybridCryptoService } from '../crypto/hybridCryptoService';
import { 
  IUser, 
  IUserWithKeys, 
  IMessageDisplay, 
  IHybridEncryptedMessage, 
  IWebSocketMessage,
  IUserResponse 
} from '../types';

const SafeChatCripto: React.FC = () => {
  // Estados de autenticação
  const [isLogged, setLogged] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [userId, setUserId] = useState('');

  // Estados de chat
  const [isSelectedUser, setIsSelectUser] = useState(false);
  const [usersList, setUsersList] = useState<IUserWithKeys[]>([]);
  const [selectedUser, setSelectedUser] = useState<IUserWithKeys | null>(null);
  const [currentMessage, setCurrentMessage] = useState('');
  const [messages, setMessages] = useState<IMessageDisplay[]>([]);

  // Hooks customizados
  const { 
    userKeys, 
    isKeysLoaded, 
    loadKeysFromStorage, 
    generateNewKeys, 
    saveKeysToStorage, 
    clearKeys, 
    hasValidKeys 
  } = useUserKeys();

  // Refs
  const chatAreaRef = useRef<HTMLDivElement>(null);
  const ws = useRef<ReconnectingWebSocket | null>(null);

  // Configurações
  const WEBSOCKET_BASE_URL = process.env.REACT_APP_WEBSOCKET_URL || 'ws://localhost:8000/ws';

  // Função para fazer login/registro
  const handleLogin = useCallback(async () => {
    try {
      const response = await api.post<IUserResponse>('/register-or-login', { 
        username, 
        password 
      });

      if (response.status === 200) {
        const loggedInUser = response.data;
        
        setUserId(loggedInUser.id);
        setUsername(loggedInUser.username);
        
        // Salva dados básicos no localStorage
        localStorage.setItem('userId', loggedInUser.id);
        localStorage.setItem('username', loggedInUser.username);
        localStorage.setItem('publicEnvelopeKey', loggedInUser.public_envelope_key);
        localStorage.setItem('publicSignatureKey', loggedInUser.public_signature_key);

        // Tenta carregar chaves existentes do localStorage
        const keysLoaded = await loadKeysFromStorage(loggedInUser.id);
        
        if (!keysLoaded) {
          // Se não tem chaves locais, gera novas
          // Nota: Em um sistema real, as chaves deveriam vir do servidor
          // mas aqui geramos localmente para simplificar
          await generateNewKeys();
          await saveKeysToStorage(loggedInUser.id);
        }

        setLogged(true);
      }
    } catch (error: any) {
      console.error("Erro ao fazer login:", error.response?.data?.detail || error.message);
      alert(`Erro ao entrar ou registrar: ${error.response?.data?.detail || error.message}`);
    }
  }, [username, password, loadKeysFromStorage, generateNewKeys, saveKeysToStorage]);

  // Função para logout
  const handleLogout = useCallback(() => {
    setLogged(false);
    setUserId('');
    setUsername('');
    
    // Limpa localStorage
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    localStorage.removeItem('publicEnvelopeKey');
    localStorage.removeItem('publicSignatureKey');
    
    // Limpa chaves
    clearKeys(userId);
    
    // Limpa estados
    setIsSelectUser(false);
    setSelectedUser(null);
    setUsersList([]);
    setMessages([]);
    
    // Fecha WebSocket
    ws.current?.close();
    ws.current = null;
  }, [userId, clearKeys]);

  // Função para carregar lista de usuários
  const handleLoadUsers = useCallback(async () => {
    if (isLogged && userId) {
      try {
        const { data } = await api.get<IUser[]>('/users');
        
        // Filtra o próprio usuário e importa chaves públicas
        const otherUsers = await Promise.all(
          data
            .filter(u => u.id !== userId)
            .map(async (user) => {
              try {
                // Importa chaves públicas do usuário
                const userKeyPairs = await HybridCryptoService.importUserPublicKeys({
                  publicEnvelopeKeyHex: user.public_envelope_key,
                  publicSignatureKeyHex: user.public_signature_key
                });

                return {
                  ...user,
                  envelopePublicKey: userKeyPairs.envelopeKeys.publicKey,
                  signaturePublicKey: userKeyPairs.signatureKeys.publicKey
                } as IUserWithKeys;
              } catch (error) {
                console.error(`Erro ao importar chaves do usuário ${user.username}:`, error);
                return user as IUserWithKeys;
              }
            })
        );

        setUsersList(otherUsers);
      } catch (error) {
        console.error("Erro ao carregar lista de usuários:", error);
      }
    }
  }, [isLogged, userId]);

  // Função para carregar mensagens entre usuários
  const handleLoadMessages = useCallback(async (selectedUserId: string) => {
    if (isLogged && userId && selectedUserId) {
      try {
        const { data } = await api.get<IMessageDisplay[]>(`/messages/${userId}/${selectedUserId}`);
        setMessages(data);
      } catch (error) {
        console.error("Erro ao carregar mensagens:", error);
        alert("Erro ao carregar mensagens. Verifique o console.");
      }
    }
  }, [isLogged, userId]);

  // Função para selecionar usuário
  const handleSelectUser = useCallback(async (user: IUserWithKeys) => {
    if (isLogged) {
      setIsSelectUser(true);
      setSelectedUser(user);
      setMessages([]);
      await handleLoadMessages(user.id);
    }
  }, [isLogged, handleLoadMessages]);

  // Função para enviar mensagem
  const handleSendMessage = useCallback(async () => {
    if (!userId || !selectedUser || !currentMessage.trim() || !hasValidKeys() || !userKeys) {
      console.warn("Não é possível enviar mensagem: dados incompletos");
      alert("Erro: Dados incompletos para enviar mensagem.");
      return;
    }

    if (ws.current?.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket não está pronto");
      alert("Conexão com o chat não está ativa. Tente novamente em alguns instantes.");
      return;
    }

    if (!selectedUser.envelopePublicKey) {
      console.warn("Chave pública do destinatário não disponível");
      alert("Erro: Chave pública do destinatário não disponível.");
      return;
    }

    try {
      // Criptografa mensagem usando o novo sistema híbrido
      const encryptedMessage = await HybridCryptoService.encryptMessage(
        currentMessage,
        userKeys.signatureKeys.privateKey,  // Chave privada de assinatura do remetente
        selectedUser.envelopePublicKey      // Chave pública de envelope do destinatário
      );

      // Prepara payload para envio
      const messagePayload: IHybridEncryptedMessage = {
        ...encryptedMessage,
        sender_id: userId,
        recipient_id: selectedUser.id
      };

      // Envia via WebSocket
      const wsMessage = {
        type: "CHAT_MESSAGE" as const,
        payload: messagePayload
      };

      ws.current.send(JSON.stringify(wsMessage));

      // Adiciona mensagem localmente (será substituída pela do servidor)
      const localMessage: IMessageDisplay = {
        id: uuidv4(),
        content: currentMessage,
        created_at: new Date().toISOString(),
        sender_id: userId,
        sender_username: username,
        recipient_id: selectedUser.id,
        recipient_username: selectedUser.username,
        is_integrity_valid: true
      };

      setMessages(prev => [...prev, localMessage]);
      setCurrentMessage('');

    } catch (error) {
      console.error("Erro ao enviar mensagem:", error);
      alert("Erro ao enviar mensagem. Verifique o console.");
    }
  }, [userId, username, selectedUser, currentMessage, hasValidKeys, userKeys]);

  // Efeito para carregar dados do localStorage
  useEffect(() => {
    const storedUserId = localStorage.getItem('userId');
    const storedUsername = localStorage.getItem('username');

    if (storedUserId && storedUsername) {
      setUserId(storedUserId);
      setUsername(storedUsername);
      
      // Carrega chaves do usuário
      loadKeysFromStorage(storedUserId).then(loaded => {
        if (loaded) {
          setLogged(true);
        }
      });
    }
  }, [loadKeysFromStorage]);

  // Efeito para gerenciar WebSocket
  useEffect(() => {
    if (isLogged && userId && isKeysLoaded) {
      // Cria conexão WebSocket
      if (!ws.current || ws.current.readyState === WebSocket.CLOSED) {
        const websocketUrl = `${WEBSOCKET_BASE_URL}/${userId}`;
        console.log(`Conectando WebSocket: ${websocketUrl}`);
        
        ws.current = new ReconnectingWebSocket(websocketUrl);

        ws.current.onopen = () => {
          console.log('WebSocket conectado!');
          handleLoadUsers();
        };

        ws.current.onmessage = async (event) => {
          try {
            const wsMessage: IWebSocketMessage = JSON.parse(event.data);
            console.log("Mensagem WebSocket recebida:", wsMessage);

            if (wsMessage.type === "CHAT_MESSAGE" && wsMessage.payload) {
              const receivedMessage: IMessageDisplay = wsMessage.payload;
              
              // Verifica se é da conversa atual
              if (selectedUser && 
                  ((receivedMessage.sender_id === userId && receivedMessage.recipient_id === selectedUser.id) ||
                   (receivedMessage.sender_id === selectedUser.id && receivedMessage.recipient_id === userId))) {
                
                setMessages(prev => {
                  const exists = prev.some(msg => msg.id === receivedMessage.id);
                  return exists ? prev : [...prev, receivedMessage];
                });
              }
            } else if (wsMessage.type === "NEW_USER_REGISTERED" && wsMessage.user) {
              console.log("Novo usuário registrado:", wsMessage.user);
              // Recarrega lista de usuários
              await handleLoadUsers();
            } else if (wsMessage.type === "ERROR") {
              console.error("Erro do servidor:", wsMessage.payload);
              alert(`Erro do chat: ${wsMessage.error || JSON.stringify(wsMessage.payload)}`);
            }
          } catch (error) {
            console.error("Erro ao processar mensagem WebSocket:", error);
          }
        };

        ws.current.onclose = (event) => {
          console.log('WebSocket desconectado:', event.code, event.reason);
        };

        ws.current.onerror = (error) => {
          console.error('Erro WebSocket:', error);
        };
      }

      return () => {
        if (!isLogged && ws.current) {
          ws.current.close();
          ws.current = null;
        }
      };
    }
  }, [isLogged, userId, isKeysLoaded, selectedUser, handleLoadUsers, WEBSOCKET_BASE_URL]);

  // Efeito para scroll automático do chat
  useEffect(() => {
    if (chatAreaRef.current) {
      chatAreaRef.current.scrollTop = chatAreaRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <Container>
      <h1>Safe Chat Cripto</h1>
      {!isLogged ? (
        <SectionLogon>
          <Input
            type='text'
            placeholder='Nome de Usuário'
            value={username}
            onChange={({ target }) => setUsername(target.value)}
          />
          <Input
            type='password'
            placeholder='Senha'
            value={password}
            onChange={({ target }) => setPassword(target.value)}
          />
          <Button type='button' onClick={handleLogin}>
            Entrar
          </Button>
        </SectionLogon>
      ) : (
        <SectionLogged>
          <h2>Olá {username}</h2>
          <Button type='button' onClick={handleLogout}>
            Sair
          </Button>
        </SectionLogged>
      )}

      {isLogged && (
        <ContainerChat>
          <SectionChatList>
            <h2>Lista de usuários</h2>
            <UserListArea>
              {usersList.length > 0 ? (
                usersList.map(user => (
                  <UserCard
                    key={user.id}
                    type='button'
                    className={selectedUser?.id === user.id ? 'selected' : ''}
                    onClick={() => handleSelectUser(user)}
                  >
                    {user.username}
                  </UserCard>
                ))
              ) : (
                <p>Nenhum outro usuário disponível.</p>
              )}
            </UserListArea>
          </SectionChatList>

          <SectionChat>
            {isSelectedUser && selectedUser ? (
              <>
                <h2>Conversando com: {selectedUser.username}</h2>
                <ChatArea ref={chatAreaRef}>
                  {messages.map((item) => (
                    <ChatCard key={item.id} isSelfMessage={item.sender_id === userId}>
                      <span>{item.sender_username}:</span>
                      <div>{item.content}</div>
                      {item.is_integrity_valid === false && (
                        <small style={{ color: 'red' }}>
                          ⚠️ Integridade comprometida!
                        </small>
                      )}
                      <small>{new Date(item.created_at).toLocaleString()}</small>
                    </ChatCard>
                  ))}
                </ChatArea>

                <ChatUser>
                  <TextAreaChat
                    placeholder='Escreva sua mensagem...'
                    value={currentMessage}
                    onChange={({ target }) => setCurrentMessage(target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                  />
                  <Button type='button' onClick={handleSendMessage}>
                    Enviar
                  </Button>
                </ChatUser>
              </>
            ) : (
              <p>Selecione um usuário na lista para iniciar uma conversa.</p>
            )}
          </SectionChat>
        </ContainerChat>
      )}
    </Container>
  );
};

export default SafeChatCripto;