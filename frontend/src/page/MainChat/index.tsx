import React, { useCallback, useState, useEffect, useRef } from 'react';
import {v4 as uuidv4} from 'uuid'
import ReconnectingWebSocket from 'reconnecting-websocket';

import { Container, SectionLogon, Button, Input, SectionLogged, ChatArea, ChatCard, SectionChat, TextAreaChat, ChatUser, ContainerChat, SectionChatList, UserListArea, UserCard } from './styles';

import api from '../../services/api';
import { HybridCryptoService, HybridEncryptedMessage } from '../../crypto/hybridCryptoService';
import { importPublicKeyFromHex, importPrivateKeyFromBase64 } from '../../crypto/rsaOperations';

// --- Interfaces para o Frontend ---

// Interface para um usuário na lista de contatos
interface IUserInList {
    id: string;
    username: string;
    public_envelope_key: string; // HEX string da chave pública para envelope
    public_signature_key: string; // HEX string da chave pública para assinatura
    envelope_crypto_key?: CryptoKey; // Objeto CryptoKey importado para criptografia
    signature_crypto_key?: CryptoKey; // Objeto CryptoKey importado para verificação
}

// Interface para mensagens recebidas do backend (já descriptografadas)
interface IMessagesDisplay {
    id: string;
    content: string; // Conteúdo já descriptografado pelo backend
    created_at: string;
    sender_id: string;
    sender_username: string;
    recipient_id: string;
    recipient_username: string;
    is_integrity_valid: boolean; // Flag de validade da integridade (do backend)
}

// Interface para a mensagem híbrida que será enviada AO BACKEND
interface IMessageHybridOut {
    Ch: string;    // Hash assinado (base64)
    Mc: string;    // Mensagem criptografada com AES (base64)
    Cksi: string;  // Chave AES criptografada com RSA (base64)
    nonce: string; // Nonce do AES-GCM (base64)
    sender_id: string;
    recipient_id: string;
}

// Interface para mensagens WebSocket recebidas do backend (com um tipo e payload)
interface IWebSocketMessage {
    type: "CHAT_MESSAGE" | "NEW_USER_REGISTERED" | "ERROR";
    payload?: any; // Pode ser IMessageDisplay ou IUserInList ou um objeto de erro
    user?: IUserInList; // Para mensagens NEW_USER_REGISTERED
    error?: string; // Para mensagens de erro
}

const MainChat: React.FC = () => {
    // Função para carregar e usar as chaves vindas do backend
    const loadBackendKeys = useCallback(async (userData: any) => {
        try {
            // Carrega as chaves privadas vindas do backend
            const envelopePrivateKey = await importPrivateKeyFromBase64(
                userData.private_envelope_key, 
                "RSA-OAEP", 
                ["decrypt"]
            );
            console.log("Passou envelopePrivateKey")
            const signaturePrivateKey = await importPrivateKeyFromBase64(
                userData.private_signature_key, 
                "RSA-PSS", 
                ["sign"]
            );
            console.log('Passou signaturePrivateKey')
            // Carrega as chaves públicas vindas do backend
            const envelopePublicKey = await importPublicKeyFromHex(
                userData.public_envelope_key,
                "RSA-OAEP",
                ["encrypt"]
            );
            console.log('Passou envelopePublicKey')
            const signaturePublicKey = await importPublicKeyFromHex(
                userData.public_signature_key,
                "RSA-PSS",
                ["verify"]
            );
            console.log('Passou signaturePublicKey')
            // Armazena as referências das chaves do backend
            loggedInUserEnvelopeKeyObj.current = envelopePublicKey;
            loggedInUserSignatureKeyObj.current = signaturePublicKey;
            loggedInUserEnvelopePrivateKey.current = envelopePrivateKey;
            loggedInUserSignaturePrivateKey.current = signaturePrivateKey;
            
            // Salva as chaves no localStorage para uso futuro
            localStorage.setItem(`envelope_private_${userData.id}`, userData.private_envelope_key);
            localStorage.setItem(`signature_private_${userData.id}`, userData.private_signature_key);
            localStorage.setItem(`envelope_public_${userData.id}`, userData.public_envelope_key);
            localStorage.setItem(`signature_public_${userData.id}`, userData.public_signature_key);
            
            console.log("Chaves do backend carregadas com sucesso");
        } catch (error) {
            console.error("Erro ao carregar chaves do backend:", error);
            throw error;
        }
    }, []);

    const [isLogged, setLogged] = useState(false);
    const [isSelectedUser, setIsSelectUser] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [userId, setUserId] = useState(''); // ID do usuário logado

    // Refs para os objetos CryptoKey das chaves do usuário logado (para criptografia)
    const loggedInUserEnvelopeKeyObj = useRef<CryptoKey | null>(null);
    const loggedInUserSignatureKeyObj = useRef<CryptoKey | null>(null);
    // Refs para as chaves privadas (necessárias para assinatura e descriptografia)
    const loggedInUserEnvelopePrivateKey = useRef<CryptoKey | null>(null);
    const loggedInUserSignaturePrivateKey = useRef<CryptoKey | null>(null);


    const [usersList, setUsersList] = useState<IUserInList[]>([]); // Lista de todos os usuários para o chat
    const [selectedUser, setSelectedUser] = useState<IUserInList | null>(null); // Usuário selecionado para conversar

    const [currentMessage, setCurrentMessage] = useState('');
    const chatAreaRef = useRef<HTMLDivElement>(null);

    // Estado para as mensagens da conversa atual (já descriptografadas pelo backend)
    const [messages, setMessages] = useState<IMessagesDisplay[]>([]);

    // Ref para a instância do WebSocket - AGORA GERENCIADA AQUI
    const ws = useRef<ReconnectingWebSocket | null>(null);

    const WEBSOCKET_BASE_URL = process.env.REACT_APP_WEBSOCKET_URL || 'wss://localhost:8000/ws'; // URL base do WebSocket

    // Função para lidar com o login do usuário
    const handleLogin = useCallback(async () => {
        try {
            const response = await api.post('/register-or-login', { username, password }); 
            console.log("Login/Registro Response:", response.data);
            if (response.status === 200) {
                const loggedInUser = response.data;
                setUserId(loggedInUser.id);
                setUsername(loggedInUser.username);
                
                // Armazena as informações básicas do usuário
                localStorage.setItem('userId', loggedInUser.id);
                localStorage.setItem('username', loggedInUser.username);

                // Sempre usa as chaves vindas do backend (não gera localmente)
                console.log("Carregando chaves do backend");
                await loadBackendKeys(loggedInUser);
                
                setLogged(true);
            }
        } catch (error: any) {
            console.error("Erro ao fazer login:", error.response?.data?.detail || error.message);
            alert(`Erro ao entrar ou registrar: ${error.response?.data?.detail || error.message}`);
        }
    }, [username, password, loadBackendKeys]);

    // Função para carregar mensagens entre o usuário logado e o usuário selecionado
    const handleLoadMessages = useCallback(async (selectedUserId: string) => {
        if (isLogged && userId && selectedUserId) {
            try {
                // Novo endpoint para pegar mensagens entre dois usuários
                const { data } = await api.get<IMessagesDisplay[]>(`/messages/${userId}/${selectedUserId}`);
                console.log("Mensagens carregadas (descriptografadas pelo backend):", data);
                setMessages(data);
            } catch (error) {
                console.error("Erro ao carregar mensagens:", error);
                alert("Erro ao carregar mensagens. Verifique o console.");
            }
        }
    }, [isLogged, userId]);

    // Função para selecionar um usuário na lista de chats
    const handleSelectUser = useCallback(async (user: IUserInList) => {
        if (isLogged) {
            setIsSelectUser(true);
            setSelectedUser(user);
            setMessages([]); // Limpa as mensagens da conversa anterior
            handleLoadMessages(user.id); // Carrega mensagens da conversa com o usuário selecionado
        }
    }, [isLogged, handleLoadMessages]);

    // Função para lidar com o logout
    const handleLogout = useCallback(() => {
        setLogged(false);
        setUserId('');
        setUsername('');
        loggedInUserEnvelopeKeyObj.current = null;
        loggedInUserSignatureKeyObj.current = null;
        loggedInUserEnvelopePrivateKey.current = null;
        loggedInUserSignaturePrivateKey.current = null;
        
        // Remove todas as chaves do localStorage
        // Nota: Mantemos as chaves privadas para reuso futuro
        localStorage.removeItem('userId');
        localStorage.removeItem('username');
        
        setIsSelectUser(false);
        setSelectedUser(null);
        setUsersList([]);
        setMessages([]);
        ws.current?.close(); // Fecha a conexão WebSocket (agora via useRef)
        ws.current = null; // Limpa a referência
    }, []);


    // Função para enviar mensagem (agora com criptografia híbrida)
    const handleSendMessage = useCallback(async () => {
        // Verifica se há um usuário logado, um usuário selecionado e uma mensagem para enviar
        // Para o sistema híbrido, precisamos das chaves do destinatário e das chaves do remetente
        if (!userId || !selectedUser || !currentMessage.trim() || 
            !loggedInUserSignaturePrivateKey.current || !selectedUser.envelope_crypto_key) {
            console.warn("Não é possível enviar mensagem: Dados incompletos para criptografia híbrida.");
            alert("Erro: Dados incompletos para enviar mensagem. Tente fazer login novamente.");
            return;
        }
        
        // Verifica se o WebSocket está conectado
        if (ws.current?.readyState !== WebSocket.OPEN) {
            console.warn("WebSocket não está pronto para enviar mensagem.");
            alert("Conexão com o chat não está ativa. Tente novamente em alguns instantes.");
            return;
        }

        try {
            // Usa o serviço de criptografia híbrida para criptografar a mensagem
            const encryptedMessage: HybridEncryptedMessage = await HybridCryptoService.encryptMessage(
                currentMessage,
                loggedInUserSignaturePrivateKey.current, // Chave PRIVADA de assinatura do remetente
                selectedUser.envelope_crypto_key         // Chave pública de envelope do destinatário
            );

            // Objeto da mensagem híbrida para enviar ao backend
            const messagePayload: IMessageHybridOut = {
                Ch: encryptedMessage.Ch,
                Mc: encryptedMessage.Mc,
                Cksi: encryptedMessage.Cksi,
                nonce: encryptedMessage.nonce,
                sender_id: userId,          // ID do remetente (você)
                recipient_id: selectedUser.id // ID do destinatário (usuário selecionado)
            };

            // Encapsula a mensagem de chat com um tipo para o WebSocket
            const wsMessage = {
                type: "CHAT_MESSAGE",
                payload: messagePayload
            };

            // Envia a mensagem híbrida cifrada como uma string JSON via WebSocket
            ws.current.send(JSON.stringify(wsMessage)); 
            
            // Adiciona a mensagem imediatamente à tela do remetente
            const selfSentMessage: IMessagesDisplay = {
                id: uuidv4(),
                content: currentMessage, // Usa o conteúdo plaintext original
                created_at: new Date().toISOString(),
                sender_id: userId,
                sender_username: username,
                recipient_id: selectedUser.id,
                recipient_username: selectedUser.username,
                is_integrity_valid: true // Assumimos que é válida já que você acabou de criar
            };

            setMessages((prevMessages) => [...prevMessages, selfSentMessage]);
            setCurrentMessage(''); // Limpa o campo de entrada

        } catch (error) {
            console.error("Erro ao enviar mensagem híbrida cifrada:", error);
            alert("Erro ao enviar mensagem cifrada. Verifique o console.");
        }
    }, [userId, username, selectedUser, currentMessage]); // Dependências sem referências mutáveis

    // Função para carregar a lista de todos os usuários (exceto o próprio)
    const handleLoadUsers = useCallback(async () => {
        if (isLogged && userId) { // Garante que o usuário esteja logado
            try {
                const { data } = await api.get<IUserInList[]>('/users'); 
                console.log("Dados dos usuários recebidos:", data);
                
                // Filtra o próprio usuário da lista e importa as chaves públicas
                const otherUsers = await Promise.all(
                    data.filter(u => u.id !== userId && u.public_envelope_key && u.public_signature_key) // Apenas usuários com ambas as chaves
                        .map(async (u) => {
                            try {
                                const envelopeKey = await importPublicKeyFromHex(
                                    u.public_envelope_key, 
                                    "RSA-OAEP", 
                                    ["encrypt"]
                                );
                                const signatureKey = await importPublicKeyFromHex(
                                    u.public_signature_key, 
                                    "RSA-PSS", 
                                    ["verify"]
                                );
                                
                                return {
                                    ...u,
                                    envelope_crypto_key: envelopeKey,
                                    signature_crypto_key: signatureKey
                                };
                            } catch (error) {
                                console.error(`Erro ao importar chaves do usuário ${u.username}:`, error);
                                return null; // Filtra usuários com chaves inválidas
                            }
                        })
                );
                
                // Remove usuários que tiveram erro na importação de chaves
                const validUsers = otherUsers.filter(u => u !== null) as IUserInList[];
                setUsersList(validUsers);
                console.log("Lista de usuários carregada:", validUsers);
            } catch (error) {
                console.error("Erro ao carregar lista de usuários:", error);
            }
        }
    }, [isLogged, userId]);


    // Efeito para carregar credenciais do localStorage na montagem
    useEffect(() => {
        const storedUserId = localStorage.getItem('userId');
        const storedUsername = localStorage.getItem('username');

        if (storedUserId && storedUsername) {
            setUserId(storedUserId);
            setUsername(storedUsername);
            
            // Verifica se existem chaves privadas para este usuário (vindas do backend)
            const storedEnvelopePrivate = localStorage.getItem(`envelope_private_${storedUserId}`);
            const storedSignaturePrivate = localStorage.getItem(`signature_private_${storedUserId}`);
            const storedEnvelopePublic = localStorage.getItem(`envelope_public_${storedUserId}`);
            const storedSignaturePublic = localStorage.getItem(`signature_public_${storedUserId}`);
            
            if (storedEnvelopePrivate && storedSignaturePrivate && storedEnvelopePublic && storedSignaturePublic) {
                // Reconstitui o objeto userData e carrega as chaves
                const userData = {
                    id: storedUserId,
                    username: storedUsername,
                    private_envelope_key: storedEnvelopePrivate,
                    private_signature_key: storedSignaturePrivate,
                    public_envelope_key: storedEnvelopePublic,
                    public_signature_key: storedSignaturePublic
                };
                
                loadBackendKeys(userData).then(() => {
                    setLogged(true); // Define como logado após carregar as chaves
                }).catch((error: any) => {
                    console.error("Erro ao carregar chaves do localStorage:", error);
                    // Se as chaves estiverem corrompidas, forçamos o relogin.
                    handleLogout(); 
                });
            } else {
                // Usuário precisa fazer login para obter chaves do backend
                console.log("Usuário precisa fazer login para obter chaves do backend");
            }
        }
    }, [handleLogout, loadBackendKeys]); // Executa apenas uma vez na montagem do componente


    // Efeito para gerenciar a conexão WebSocket e o carregamento inicial de dados
    useEffect(() => {
        // Se o usuário estiver logado E o userId for válido
        if (isLogged && userId) {
            // Se não há instância de WS OU se ela está fechada, cria uma nova
            if (!ws.current || ws.current.readyState === WebSocket.CLOSED) {
                const websocketUrl = `${WEBSOCKET_BASE_URL}/${userId}`;
                console.log(`Tentando conectar WebSocket para o usuário ${userId} em: ${websocketUrl}`);
                ws.current = new ReconnectingWebSocket(websocketUrl);

                ws.current.onopen = () => {
                    console.log(`WebSocket CONECTADO para o usuário ${userId}!`);
                    // Uma vez conectado, carrega a lista de usuários para exibição
                    handleLoadUsers();
                };

                ws.current.onmessage = async (event) => {
                    const wsMessage: IWebSocketMessage = JSON.parse(event.data);
                    console.log("Mensagem WebSocket recebida:", wsMessage);
                    
                    if (wsMessage.type === "CHAT_MESSAGE") {
                        const receivedMessage: IMessagesDisplay = wsMessage.payload;
                        console.log("Mensagem de chat (já descriptografada pelo backend):", receivedMessage);
                        
                        // Adiciona a mensagem à conversa SOMENTE se for para a conversa atual (sender_id ou recipient_id)
                        // E se o usuário selecionado é o mesmo que o remetente ou o destinatário
                        // Verifica se a mensagem é da conversa atual com o selectedUser OU se é uma mensagem do próprio usuário para o selectedUser
                        if (selectedUser && 
                            ((receivedMessage.sender_id === userId && receivedMessage.recipient_id === selectedUser.id) || // Você enviou para o selecionado
                             (receivedMessage.sender_id === selectedUser.id && receivedMessage.recipient_id === userId))) { // O selecionado enviou para você
                            
                            setMessages((prevMessages) => {
                                const exists = prevMessages.some(msg => msg.id === receivedMessage.id);
                                return exists ? prevMessages : [...prevMessages, receivedMessage];
                            });
                        }
                    } else if (wsMessage.type === "NEW_USER_REGISTERED") {
                        if (!wsMessage.user) {
                            console.error("Mensagem NEW_USER_REGISTERED sem dados do usuário:", wsMessage);
                            return;
                        }
                        
                        const newUser: IUserInList = wsMessage.user; 
                        console.log("NOVO USUÁRIO REGISTRADO:", newUser);
                        
                        // Verifica se o usuário tem as chaves necessárias
                        if (!newUser.public_envelope_key || !newUser.public_signature_key) {
                            console.error("Novo usuário sem chaves públicas:", newUser);
                            return;
                        }
                        
                        // Importa as chaves públicas do novo usuário e adiciona à lista
                        try {
                            const envelopeKey = await importPublicKeyFromHex(
                                newUser.public_envelope_key, 
                                "RSA-OAEP", 
                                ["encrypt"]
                            );
                            const signatureKey = await importPublicKeyFromHex(
                                newUser.public_signature_key, 
                                "RSA-PSS", 
                                ["verify"]
                            );
                            
                            const newUserWithCryptoObj = {
                                ...newUser,
                                envelope_crypto_key: envelopeKey,
                                signature_crypto_key: signatureKey
                            };
                            setUsersList(prevUsers => {
                                const exists = prevUsers.some(u => u.id === newUser.id);
                                if (exists) {
                                    console.log("Usuário já existe na lista:", newUser.username);
                                    return prevUsers;
                                } else {
                                    console.log("Adicionando novo usuário à lista:", newUser.username);
                                    return [...prevUsers, newUserWithCryptoObj];
                                }
                            });
                        } catch (error) {
                            console.error("Erro ao importar chaves públicas do novo usuário:", error);
                        }
                    } else if (wsMessage.type === "ERROR") {
                        console.error("Erro do servidor via WebSocket:", wsMessage.error || wsMessage.payload);
                        alert(`Erro do chat: ${wsMessage.error || JSON.stringify(wsMessage.payload)}`);
                    } else {
                        console.warn("Tipo de mensagem WebSocket desconhecido:", wsMessage.type, wsMessage);
                    }
                };

                ws.current.onclose = (event) => { 
                    console.log('WebSocket DESCONECTADO.', event.code, event.reason);
                };
                ws.current.onerror = (error) => { 
                    console.error('WebSocket ERRO:', error);
                };
            }
            
            // Cleanup function: Fecha o WebSocket quando o componente é desmontado ou as dependências mudam para não-logado
            return () => {
                if (!isLogged && ws.current) { 
                    console.log("Limpeza do useEffect: Fechando WebSocket.");
                    ws.current.close();
                    ws.current = null; 
                }
                if (ws.current) {
                    ws.current.onopen = null;
                    ws.current.onmessage = null;
                    ws.current.onclose = null;
                    ws.current.onerror = null;
                }
            };
        } else {
            // Se não estiver logado, garante que o WebSocket esteja fechado
            if (ws.current && ws.current.readyState !== WebSocket.CLOSED) {
                console.log("Usuário não logado ou userId inválido. Fechando WebSocket existente.");
                ws.current.close();
                ws.current = null;
            }
        }
    }, [isLogged, userId, selectedUser, handleLoadUsers, handleLogout, WEBSOCKET_BASE_URL]); // Dependências

    // Efeito para scrollar para o final do chat
    useEffect(() => {
        if (chatAreaRef.current) {
            chatAreaRef.current.scrollTop = chatAreaRef.current.scrollHeight;
        }
    }, [messages]); // Rola sempre que novas mensagens chegam

    // Renderização do componente
    return (
        <Container>
            <h1>Safe Chat</h1>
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
                    <Button type='button' onClick={handleLogin}>Entrar</Button>
                </SectionLogon>
            ) : (
                <SectionLogged>
                    <h2>Olá {username || "Usuário"}</h2>
                    <Button type='button' onClick={handleLogout}>Sair</Button>
                </SectionLogged>
            )}

            {isLogged && (
                <ContainerChat>
                    <SectionChatList>
                        <h2>Lista de usuários</h2>
                        <UserListArea>
                            {
                                usersList.length > 0 ? (
                                    usersList.map(user => (
                                        <UserCard
                                            key={user.id}
                                            type='button'
                                            // Adiciona classe para destacar o usuário selecionado
                                            className={selectedUser?.id === user.id ? 'selected' : ''}
                                            onClick={() => handleSelectUser(user)}
                                        >
                                            {user.username}
                                        </UserCard>
                                    ))
                                ) : (
                                    <p>Nenhum outro usuário disponível.</p>
                                )
                            }
                        </UserListArea>
                    </SectionChatList>
                    <SectionChat>
                        {isSelectedUser && selectedUser ? ( // Verifica se um usuário está selecionado
                            <>
                                <h2>Conversando com: {selectedUser.username}</h2>
                                <ChatArea ref={chatAreaRef}>
                                    {messages.map((item) => (
                                        // isSelfMessage é para estilização, se 'styles.ts' o suportar
                                        // Compara o sender_id com o userId logado
                                        <ChatCard key={item.id} isSelfMessage={item.sender_id === userId}>
                                            <span>{item.sender_username}:</span> {/* Usa sender_username do backend */}
                                            <div>{item.content}</div> {/* Conteúdo já descriptografado */}
                                            
                                            {item.is_integrity_valid === false && (
                                                <small style={{ color: 'red' }}>⚠️ Integridade comprometida!</small>
                                            )}

                                            {item.is_integrity_valid === true && (
                                                <small style={{ color: 'green' }}>✅ Mensagem íntegra!</small>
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
                                            if (e.key === 'Enter' && !e.shiftKey) { // Permite Shift+Enter para quebra de linha
                                                e.preventDefault(); // Previne quebra de linha padrão
                                                handleSendMessage();
                                            }
                                        }}
                                    />
                                    <Button type='button' onClick={handleSendMessage}>Enviar</Button>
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
}

export default MainChat;