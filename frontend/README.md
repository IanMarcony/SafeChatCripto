# Frontend do Safe Chat (React, TypeScript)

Este repositório contém o # Safe Chat Cripto - Frontend

Interface web do **Safe Chat Cripto** desenvolvida em **React 19** com **TypeScript**. Implementa **criptografia híbrida (RSA + AES) com assinatura digital** no lado cliente para comunicação segura end-to-end.

---

## 🏗️ Arquitetura

O frontend utiliza uma arquitetura modular baseada em React com TypeScript:

```
frontend/src/
├── crypto/                          # Módulos de criptografia
│   ├── rsaOperations.ts            # Operações RSA (Web Crypto API)
│   ├── aesOperations.ts            # Operações AES-GCM 
│   ├── hybridCryptoService.ts      # Serviço de criptografia híbrida
│   └── types.ts                    # Tipos TypeScript para crypto
├── components/                      # Componentes React
│   ├── UserSelection.tsx           # Seleção de usuários
│   ├── ChatWindow.tsx             # Janela de chat
│   ├── MessageInput.tsx           # Input de mensagens
│   └── ConnectionStatus.tsx       # Status da conexão
├── hooks/                          # React Hooks customizados
│   ├── useWebSocket.ts            # Hook para WebSocket
│   ├── useCrypto.ts               # Hook para operações crypto
│   └── useChat.ts                 # Hook para lógica de chat
├── types/                          # Definições de tipos
│   ├── user.ts                    # Tipos de usuário
│   ├── message.ts                 # Tipos de mensagem
│   └── websocket.ts               # Tipos WebSocket
├── services/                       # Serviços externos
│   └── api.ts                     # Cliente HTTP para backend
├── utils/                          # Utilitários
│   └── CriptoUtils.ts            # Funções auxiliares (legacy)
├── styles/                         # Estilos globais
│   └── global.ts                  # Styled-components globais
├── App.tsx                        # Componente principal
└── index.tsx                      # Ponto de entrada
```

---

## 🔐 Sistema Criptográfico Cliente

### Implementação do Fluxo Híbrido

O frontend implementa criptografia híbrida usando **Web Crypto API** nativa do navegador:

**1. Geração de Chaves (Primeira Conexão)**
```typescript
// Gera 2 pares RSA 2048 para cada usuário:
// - Par envelope: criptografar/descriptografar chaves AES  
// - Par assinatura: assinar/verificar hashes SHA-256
const userKeys = await HybridCryptoService.generateUserKeys();
```

**2. Criptografia de Mensagem (Envio)**
```typescript
// Gera chave AES única para cada mensagem
// Criptografa mensagem com AES-GCM
// Criptografa chave AES com RSA público do destinatário
// Assina hash SHA-256 da mensagem com RSA privado do remetente
const encrypted = await hybridService.encryptMessage(
  messageText,
  recipientEnvelopeKey,
  senderSignatureKey
);

// Resultado: { Ch, Mc, Cksi, nonce }
```

**3. Descriptografia de Mensagem (Recebimento)**
```typescript
// Descriptografa chave AES com RSA privado
// Descriptografa mensagem com chave AES
// Verifica assinatura com RSA público do remetente
const { message, isValid } = await hybridService.decryptMessage(
  encryptedData,
  recipientEnvelopeKey,
  senderSignatureKey
);
```

### Tecnologias Criptográficas

- **RSA-OAEP 2048**: Criptografia assimétrica para chaves AES
- **RSA-PSS 2048**: Assinatura digital de hashes
- **AES-GCM 128**: Criptografia simétrica das mensagens  
- **SHA-256**: Geração de hashes para integridade
- **Web Crypto API**: Implementação nativa do navegador

---

## 🛠️ Instalação e Configuração

### Pré-requisitos

- **Node.js** 18+ (com npm/yarn)
- **Navegador moderno** com Web Crypto API
- **Backend Safe Chat Cripto** rodando

### Instalação

1. **Clone o repositório e navegue para o frontend**:
   ```bash
   cd frontend
   ```

2. **Instale as dependências**:
   ```bash
   # Com npm
   npm install
   
   # Com yarn
   yarn install
   ```

3. **Configure o ambiente** (opcional):
   ```bash
   # Crie .env.local para configurações
   echo "REACT_APP_BACKEND_URL=http://localhost:8000" > .env.local
   ```

### Executando em Desenvolvimento

```bash
# Com npm
npm start

# Com yarn  
yarn start
```

A aplicação estará disponível em: `http://localhost:3000`

---

## 🎯 Funcionalidades

### Fluxo de Usuário

1. **Seleção de Usuário**: Escolha ou crie um usuário
2. **Geração de Chaves**: Chaves RSA são geradas automaticamente
3. **Seleção de Destinatário**: Escolha com quem conversar
4. **Chat Criptografado**: Mensagens são criptografadas end-to-end
5. **Tempo Real**: WebSocket para comunicação instantânea

### Interface de Chat

- **Lista de Usuários**: Todos os usuários disponíveis
- **Janela de Chat**: Histórico de mensagens descriptografadas
- **Input de Mensagem**: Campo para digitar mensagens
- **Status da Conexão**: Indicador de conectividade WebSocket
- **Indicador de Integridade**: Validação da assinatura digital

---

## 🔗 Integração com Backend

### Endpoints HTTP

```typescript
// Listar usuários registrados
const users = await api.get('/users');

// Registrar/login usuário
const user = await api.post('/register-or-login', {
  username: 'ian',
  password: 'senha123'
});

// Buscar histórico de mensagens
const messages = await api.get(`/messages/${user1Id}/${user2Id}`);
```

### WebSocket

```typescript
// Conexão em tempo real
const ws = new WebSocket(`ws://localhost:8000/ws/${userId}`);

// Enviar mensagem criptografada
ws.send(JSON.stringify({
  type: "CHAT_MESSAGE", 
  payload: {
    Ch: "hash-assinado-base64",
    Mc: "mensagem-criptografada-base64",
    Cksi: "chave-aes-criptografada-base64", 
    nonce: "nonce-base64",
    sender_id: senderId,
    recipient_id: recipientId
  }
}));
```

---

## 🎨 Estilos e UI

### Styled Components

```typescript
// Componentes estilizados com styled-components
const ChatContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
`;

const MessageBubble = styled.div<{ isOwn: boolean }>`
  background: ${props => props.isOwn ? '#007bff' : '#6c757d'};
  color: white;
  border-radius: 18px;
  padding: 10px 15px;
  margin: 5px;
  max-width: 70%;
  align-self: ${props => props.isOwn ? 'flex-end' : 'flex-start'};
`;
```

### Design Responsivo

- **Mobile First**: Design otimizado para dispositivos móveis
- **Flexbox**: Layout flexível e responsivo
- **CSS Grid**: Organização de componentes complexos
- **Media Queries**: Adaptação para diferentes tamanhos de tela

---

## 🧪 Desenvolvimento e Testes

### Scripts Disponíveis

```bash
# Desenvolvimento com hot reload
npm start

# Build para produção
npm run build

# Testes unitários
npm test

# Análise de bundle
npm run analyze

# Linting
npm run lint

# Formatação de código
npm run format
```

### Estrutura de Testes

```typescript
// Exemplo de teste para criptografia
import { HybridCryptoService } from '../crypto/hybridCryptoService';

describe('HybridCryptoService', () => {
  test('deve criptografar e descriptografar mensagem corretamente', async () => {
    const service = new HybridCryptoService();
    const keys = await service.generateUserKeys();
    
    const message = "Mensagem secreta";
    const encrypted = await service.encryptMessage(message, keys.envelope, keys.signature);
    const decrypted = await service.decryptMessage(encrypted, keys.envelope, keys.signature);
    
    expect(decrypted.message).toBe(message);
    expect(decrypted.isValid).toBe(true);
  });
});
```

---

## 📦 Dependências

### Principais

```json
{
  "react": "^19.0.0",
  "react-dom": "^19.0.0", 
  "typescript": "^5.2.0",
  "styled-components": "^6.1.0",
  "@types/react": "^19.0.0",
  "@types/react-dom": "^19.0.0"
}
```

### Desenvolvimento

```json
{
  "eslint": "^8.57.0",
  "prettier": "^3.1.0",
  "@testing-library/react": "^14.1.0",
  "@testing-library/jest-dom": "^6.1.0"
}
```

---

## 🚀 Build e Deploy

### Build de Produção

```bash
# Gerar build otimizado
npm run build

# O build será gerado em /build
ls build/
# index.html, static/css/, static/js/, etc.
```

### Deploy Estático

```bash
# Deploy com serve (para testes)
npx serve -s build -l 3000

# Deploy com nginx
# Copiar build/ para /var/www/html/

# Deploy com Vercel
npx vercel

# Deploy com Netlify
npx netlify deploy --prod --dir=build
```

### Configuração de Produção

```nginx
# nginx.conf para SPA
server {
    listen 80;
    server_name chat.exemplo.com;
    root /var/www/html;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    location /static {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

---

## 🔍 Debug e Troubleshooting

### Logs do Navegador

```typescript
// Habilitar logs detalhados em desenvolvimento
if (process.env.NODE_ENV === 'development') {
  console.log('Chaves geradas:', userKeys);
  console.log('Mensagem criptografada:', encrypted);
  console.log('WebSocket conectado:', ws.readyState);
}
```

### DevTools

- **React DevTools**: Inspeção de componentes e estado
- **Network Tab**: Análise de requisições HTTP/WebSocket  
- **Console**: Logs de criptografia e erros
- **Application Tab**: LocalStorage com chaves do usuário

### Problemas Comuns

**Web Crypto API não disponível**
```typescript
if (!window.crypto || !window.crypto.subtle) {
  throw new Error('Web Crypto API não suportada. Use HTTPS ou localhost.');
}
```

**Erro de CORS**
```typescript
// Configure o backend para aceitar requisições do frontend
// Em desenvolvimento: http://localhost:3000
```

**WebSocket não conecta**
```typescript
// Verifique se o backend está rodando na porta correta
// URL padrão: ws://localhost:8000/ws/{userId}
```

---

## 🔐 Segurança no Cliente

### Boas Práticas Implementadas

- **Chaves em Memória**: Chaves privadas nunca tocam LocalStorage
- **Web Crypto API**: Criptografia nativa do navegador
- **Limpeza de Memória**: Variáveis sensíveis são zeradas
- **Validação de Entrada**: Sanitização de inputs do usuário

### Considerações de Segurança

```typescript
// ❌ NUNCA faça isso
localStorage.setItem('privateKey', privateKey);

// ✅ Mantenha chaves em memória apenas
class SecureKeyStore {
  private keys: Map<string, CryptoKey> = new Map();
  
  storeKey(id: string, key: CryptoKey) {
    this.keys.set(id, key);
  }
  
  clear() {
    this.keys.clear(); // Limpa da memória
  }
}
```

---

## 📱 Compatibilidade

### Navegadores Suportados

- **Chrome/Edge**: 60+ (Web Crypto API completa)
- **Firefox**: 55+ (RSA-OAEP, AES-GCM)  
- **Safari**: 11+ (RSA-PSS a partir da v14)
- **Mobile**: Chrome/Safari mobile moderno

### Detecção de Suporte

```typescript
const checkCryptoSupport = async () => {
  try {
    await crypto.subtle.generateKey(
      { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["encrypt", "decrypt"]
    );
    return true;
  } catch {
    return false;
  }
};
```

---

## 🎓 Exemplos de Uso

### Integração Básica

```typescript
import { HybridCryptoService } from './crypto/hybridCryptoService';

const App = () => {
  const [cryptoService] = useState(new HybridCryptoService());
  
  const sendMessage = async (text: string, recipientKey: CryptoKey) => {
    const encrypted = await cryptoService.encryptMessage(
      text, 
      recipientKey, 
      mySignatureKey
    );
    
    websocket.send(JSON.stringify({
      type: 'CHAT_MESSAGE',
      payload: encrypted
    }));
  };
  
  return <ChatInterface onSendMessage={sendMessage} />;
};
```

---

Este frontend implementa um sistema completo de criptografia híbrida no navegador, proporcionando segurança end-to-end com uma interface moderna e responsiva. Ele se comunica com o backend Python (FastAPI) via APIs REST e WebSockets (WSS). O projeto foi projetado para um **chat individual e seguro**, com foco na criptografia de mensagens (RSA) e verificação de integridade (SHA256) onde o servidor atua como um intermediário confiável que descriptografa e retransmite as mensagens. A aplicação utiliza **TLS (Transport Layer Security)** para proteger todas as comunicações.

---

## 🚀 Visão Geral do Projeto

O Safe Chat oferece uma plataforma para usuários se comunicarem de forma individual e segura. As principais características incluem:

* **Autenticação de Usuário**: Registro e login para gerenciar usuários, onde o backend gera um par de chaves assimétricas (pública/privada) para cada usuário.
* **Chat Individual Protegido**: Usuários podem selecionar outro usuário na lista para iniciar uma conversa privada.
* **Criptografia Assimétrica de Mensagens**:
    * As mensagens são criptografadas no frontend utilizando a **chave pública do *próprio remetente***.
    * O backend recebe a mensagem cifrada, a **descriptografa com a chave privada do remetente** e a retransmite em texto claro para o destinatário.
    * Isso significa que o **servidor tem acesso ao conteúdo das mensagens** para fins de registro e moderação, mas a mensagem é protegida durante o trânsito do cliente para o servidor.
* **Verificação de Integridade (Hash SHA256)**: Cada mensagem é acompanhada de um hash SHA256 do seu conteúdo original (plaintext), gerado no frontend. O backend verifica este hash após a descriptografia para garantir que a mensagem não foi adulterada durante o envio.
* **Histórico de Mensagens**: Conversas anteriores são carregadas e exibidas ao selecionar um contato.
* **Atualização de Lista de Usuários em Tempo Real**: Novas contas registradas são automaticamente adicionadas à lista de usuários de todos os clientes conectados via WebSocket.
* **Comunicação Segura (TLS)**: Todas as requisições HTTPs e WebSockets (WSS) são criptografadas.

---

## 🛠️ Tecnologias Principais

* **React 19.x**: Biblioteca JavaScript para construção de interfaces de usuário.
* **TypeScript**: Superconjunto tipado de JavaScript que melhora a robustez e manutenibilidade do código.
* **Axios**: Cliente HTTP baseado em Promises para o navegador, usado para comunicação com a API REST.
* **Reconnecting-WebSocket**: Biblioteca que estende a API WebSocket nativa, adicionando funcionalidade de reconexão automática.
* **Styled Components**: Biblioteca para estilização de componentes React com CSS-in-JS.
* **Web Crypto API**: API nativa do navegador para operações criptográficas (RSA, SHA256, Base64, Hex).
* **uuid**: Biblioteca para geração de UUIDs (usado para IDs temporários de mensagens no frontend).
* **Create React App (CRA)**: Ferramenta oficial para configurar um ambiente de desenvolvimento React moderno.
* **cross-env**: Ferramenta para definir variáveis de ambiente de forma cross-platform em scripts npm/yarn.

---

## 📂 Estrutura do Projeto

A estrutura do projeto segue as convenções do Create React App:

```
frontend/
├── public/               \# Arquivos públicos (favicon.ico, index.html, etc.)
├── src/
│   ├── page/             \# Contém os componentes de página (telas principais da aplicação)
│   │   └── MainChat/     \# Componente da tela principal do chat
│   │       ├── index.tsx \# Lógica e JSX do componente MainChat (o coração da aplicação)
│   │       └── styles.ts \# Estilos específicos do componente MainChat (e.g., com Styled Components)
│   ├── services/         \# Módulos para integração com serviços externos (backend)
│   │   └── api.ts        \# Configuração do Axios para comunicação REST com o backend
│   │   \# O arquivo socket.ts foi removido, a instância de WebSocket é gerenciada internamente no MainChat.
│   ├── styles/           \# Arquivos de estilização global
│   │   └── global.ts     \# Estilos globais da aplicação (e.g., com Styled Components)
│   ├── App.tsx           \# Componente principal da aplicação (geralmente gerencia layout base)
│   ├── index.tsx         \# Ponto de entrada da aplicação React no DOM
│   ├── react-app-env.d.ts\# Arquivo de declaração de tipos para ambientes Create React App
│   └── web-vitals.ts     \# Para medir a performance da aplicação
├── .env                  \# Variáveis de ambiente (URLs do backend, etc.)
├── .gitignore            \# Arquivos e diretórios a serem ignorados pelo Git
├── package-lock.json     \# Registro das dependências instaladas (npm)
├── package.json          \# Metadados do projeto e scripts npm/yarn
├── README.md             \# Este arquivo
├── tsconfig.json         \# Configurações do TypeScript
└── yarn.lock             \# Registro das dependências instaladas (Yarn)
```


---

## 🔒 Comunicação Segura e Criptografia

O frontend do Safe Chat é projetado para interagir com um backend que implementa um fluxo de criptografia específico:

* **TLS (HTTPS/WSS)**: Todas as conexões de rede são criptografadas usando TLS. Em desenvolvimento, isso exige que você aceite manualmente os certificados autoassinados do servidor React (`https://localhost:3000`) e do backend Python (`https://localhost:8000`) em seu navegador na primeira vez.
* **Geração de Chaves Assíncronas (Backend)**: Cada usuário, ao ser criado no sistema (via registro/login inicial), recebe um par de chaves RSA assimétricas (uma chave pública e uma privada) geradas pelo backend.
    * A **chave pública** do usuário logado é retornada pelo backend no momento do login e armazenada no `localStorage` do navegador para ser usada na criptografia das mensagens.
    * A **chave privada** do usuário é armazenada (não criptografada, em HEX) no banco de dados do backend, acessível apenas pelo servidor.
* **Criptografia de Mensagem (Frontend)**: Quando você envia uma mensagem, o frontend executa os seguintes passos:
    1.  Gera um **hash SHA256** do conteúdo original (plaintext) da mensagem para verificação de integridade.
    2.  **Criptografa a mensagem** usando a **sua própria chave pública (do remetente)**, que foi obtida no login e está em `localStorage`.
    3.  Envia a mensagem cifrada, o hash e os IDs do remetente/destinatário para o backend via WebSocket.
* **Processamento de Mensagens (Backend)**: O backend recebe a mensagem cifrada, usa a **chave privada do *remetente original*** (armazenada em seu banco de dados) para descriptografá-la, verifica o hash para garantir a integridade, e então retransmite a mensagem **em texto claro** para o destinatário e para o próprio remetente.
* **Exibição de Mensagens (Frontend)**: As mensagens recebidas do backend já vêm descriptografadas. O frontend as exibe diretamente, com um indicador visual caso a verificação de integridade falhe (o que pode sugerir adulteração).

---

## ⚙️ Como Começar

Para colocar o frontend em funcionamento, você deve primeiro ter o backend Python configurado e rodando.

### Pré-requisitos

Certifique-se de ter instalado em sua máquina:

* **Node.js LTS** (recomendado)
* **Yarn** (ou npm)
* Seu **Backend Python** rodando (consulte o `README.md` da pasta `backend/` para instruções de instalação e execução, incluindo a geração de certificados TLS).

### 1. Clonar o Repositório (se aplicável)

Se este frontend estiver em um repositório separado:

```bash
git clone <url_do_seu_repositorio_frontend>
cd frontend
````

### 2\. Instalar Dependências

Na raiz do diretório `frontend/`, instale as dependências:

```bash
yarn install
# ou
npm install
```

### 3\. Configurar Variáveis de Ambiente

Crie um arquivo chamado `.env` na raiz do seu projeto `frontend/` (na mesma pasta onde está o `package.json`) e adicione as URLs do seu backend Python (ajuste as portas se necessário):

```dotenv
# .env
REACT_APP_API_URL=https://localhost:8000
REACT_APP_WEBSOCKET_URL=wss://localhost:8000/ws
```

### 4\. Executar a Aplicação com TLS (HTTPS/WSS)

Certifique-se de que seu backend Python está rodando com HTTPS/WSS (conforme as instruções do `README.md` do backend).

Com o arquivo `.env` configurado e as dependências instaladas, inicie o servidor de desenvolvimento do React:

```bash
yarn start
# ou
npm start
```

O aplicativo será aberto no seu navegador (geralmente em `https://localhost:3000`). Se não abrir, acesse manualmente.

### 5\. Aceitar Certificados no Navegador (Desenvolvimento Local)

Devido ao uso de certificados autoassinados para TLS em desenvolvimento, seu navegador exibirá avisos de segurança. Para que a aplicação funcione corretamente:

1.  **Acesse o frontend:** Navegue para `https://localhost:3000` (ou a porta que seu React estiver usando). Aceite o aviso de segurança do navegador para o certificado do servidor de desenvolvimento do React.
2.  **Acesse o backend:** Em uma **nova aba** do navegador, navegue diretamente para `https://localhost:8000` (ou a porta do seu backend). Aceite o aviso de segurança para o certificado do backend Python.

Após aceitar ambos os certificados manualmente uma vez, a comunicação completa entre frontend e backend estará segura e funcional em seu ambiente local.

-----

## Contribuição

Contribuições são bem-vindas\! Sinta-se à vontade para abrir issues ou pull requests.

-----
