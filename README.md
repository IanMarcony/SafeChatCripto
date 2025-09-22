# Safe Chat Cripto

Bem-vindo ao **Safe Chat Cripto**, uma aplicação de chat em tempo real desenvolvida para **conversas individuais e seguras**. Este projeto demonstra uma arquitetura de comunicação avançada utilizando **criptografia híbrida (RSA + AES) com assinatura digital**, implementando um backend Python (FastAPI) e um frontend React (TypeScript).

---

## 🚀 Visão Geral do Projeto

O Safe Chat Cripto permite que usuários se conectem, gerenciem suas conversas privadas e troquem mensagens com **criptografia híbrida verdadeira** e **verificação de integridade** através de assinatura digital.

### 🔐 **Fluxo Criptográfico Híbrido**

O sistema implementa o seguinte fluxo de segurança:

**Envio de Mensagem (Ian → Kirk):**
1. **Hash SHA-256** da mensagem é gerado e **assinado** com a chave privada RSA do Ian = `Ch`
2. **Criptografia AES 128** da mensagem original = `Mc`
3. **Criptografia RSA** da chave AES usando a chave pública RSA do Kirk = `Cksi`
4. **Transmissão** via canal inseguro: `{Ch, Mc, Cksi, nonce}`

**Recebimento de Mensagem (Kirk):**
1. **Descriptografa** `Cksi` com sua chave privada RSA → obtém chave AES
2. **Descriptografa** `Mc` com a chave AES → obtém mensagem original
3. **Verifica** `Ch` com a chave pública RSA do Ian → confirma integridade e autenticidade

### ✨ **Características Principais**

* **Autenticação de Usuário**: Registro e login com geração automática de pares de chaves RSA 2048
* **Chat Individual Protegido**: Conversas privadas entre usuários
* **Criptografia Híbrida**: Combina RSA 2048 + AES 128 + Assinatura Digital
* **Verificação de Integridade**: Hash SHA-256 com assinatura RSA-PSS
* **Histórico de Conversas**: Mensagens persistidas e carregadas automaticamente
* **Atualização em Tempo Real**: WebSocket com reconexão automática
* **Canal Inseguro**: **SEM TLS** - toda segurança vem da criptografia aplicada

---

## 🛠️ Tecnologias Principais

### Backend (Python)

* **Python 3.8+**
* **FastAPI**: Framework web de alta performance
* **Uvicorn**: Servidor ASGI
* **SQLAlchemy**: ORM para SQLite
* **`cryptography`**: Para operações RSA, AES e SHA-256
* **SQLite**: Banco de dados relacional leve
* **Arquitetura modular**: `crypto/`, `services/`, `routes/`

### Frontend (React)

* **React 19.x**
* **TypeScript**
* **Axios**: Cliente HTTP para APIs REST
* **Reconnecting-WebSocket**: Para gerenciar conexões WS
* **Web Crypto API**: API nativa do navegador para criptografia
* **Styled Components**: Para estilização
* **Arquitetura modular**: `crypto/`, `components/`, `hooks/`, `types/`

---

## 📂 Estrutura do Repositório

```
SafeChatCripto/
├── backend/                     # Backend Python (FastAPI)
│   ├── app/
│   │   ├── crypto/             # Módulos de criptografia
│   │   │   ├── rsa_operations.py
│   │   │   ├── aes_operations.py
│   │   │   ├── hash_operations.py
│   │   │   └── hybrid_service.py
│   │   ├── services/           # Serviços de negócio
│   │   │   ├── user_service.py
│   │   │   └── message_service.py
│   │   ├── routes/             # Rotas da API
│   │   │   ├── auth.py
│   │   │   ├── messages.py
│   │   │   └── websocket.py
│   │   ├── models.py           # Modelos do banco
│   │   ├── schemas.py          # Schemas Pydantic
│   │   ├── database.py         # Configuração do DB
│   │   └── main.py            # Aplicação principal
│   ├── requirements.txt
│   └── README.md
├── frontend/                    # Frontend React (TypeScript)
│   ├── src/
│   │   ├── crypto/             # Módulos de criptografia
│   │   │   ├── rsaOperations.ts
│   │   │   ├── aesOperations.ts
│   │   │   ├── hashOperations.ts
│   │   │   └── hybridCryptoService.ts
│   │   ├── components/         # Componentes React
│   │   │   └── SafeChatCripto.tsx
│   │   ├── hooks/              # Hooks customizados
│   │   │   └── useUserKeys.ts
│   │   ├── types/              # Definições TypeScript
│   │   │   └── index.ts
│   │   ├── services/           # Serviços de API
│   │   │   └── api.ts
│   │   └── App.tsx
│   ├── package.json
│   ├── .env
│   └── README.md
└── README.md                    # Este README
```

---

## ⚙️ Como Começar

### Pré-requisitos Globais

* **Python 3.8+** e **pip**
* **Node.js LTS** e **npm/yarn**

### Passos para Iniciar o Projeto

1. **Configurar e Iniciar o Backend**:
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m app.main
   ```
   O servidor estará disponível em: `http://localhost:8000`

2. **Configurar e Iniciar o Frontend**:
   ```bash
   cd frontend
   npm install
   npm start
   ```
   A aplicação estará disponível em: `http://localhost:3000`

3. **Usar a Aplicação**:
   * Registre dois usuários diferentes
   * Faça login com cada um em abas separadas
   * Inicie uma conversa e teste a criptografia híbrida

---

## 🔒 Segurança e Fluxo Criptográfico Detalhado

### Componentes da Criptografia

1. **RSA 2048 bits (Envelope)**: Para criptografar/descriptografar chaves AES
2. **RSA 2048 bits (Assinatura)**: Para assinar/verificar hashes SHA-256
3. **AES 128 GCM**: Para criptografar/descriptografar mensagens
4. **SHA-256**: Para gerar hashes das mensagens

### Fluxo Completo

**Geração de Chaves (Registro)**:
```
UserA registra → Gera 2 pares RSA (envelope + assinatura)
               → Chaves públicas enviadas ao servidor
               → Chaves privadas armazenadas localmente
```

**Envio de Mensagem (Ian → Kirk)**:
```
Mensagem M → Hash SHA-256(M) → Assinatura RSA_Ian(Hash) = Ch
          → Chave AES aleatória → AES_encrypt(M) = Mc
          → RSA_Kirk_public(AES_key) = Cksi
          → Transmite {Ch, Mc, Cksi, nonce}
```

**Recebimento e Verificação (Kirk)**:
```
Recebe {Ch, Mc, Cksi, nonce} → RSA_Kirk_private(Cksi) = AES_key
                              → AES_decrypt(Mc) = M
                              → SHA-256(M) = Hash_new
                              → RSA_Ian_public_verify(Ch, Hash_new) = Valid?
```

### Garantias de Segurança

✅ **Confidencialidade**: Apenas Kirk pode descriptografar a mensagem  
✅ **Integridade**: Qualquer alteração é detectada pela verificação do hash  
✅ **Autenticidade**: Garante que a mensagem realmente veio do Ian  
✅ **Perfect Forward Secrecy**: Cada mensagem usa uma chave AES única  

⚠️ **Observação**: Este sistema **NÃO usa TLS** propositalmente para demonstrar segurança pela criptografia aplicada.

---

## 🧪 Testando o Sistema

1. **Teste Básico**:
   - Registre "Ian" e "Kirk"
   - Envie mensagens entre eles
   - Verifique a descriptografia automática

2. **Teste de Integridade**:
   - Intercepte mensagens na rede
   - Modifique dados e observe alertas de integridade

3. **Teste de Reconexão**:
   - Desligue/ligue a rede
   - Verifique reconexão automática do WebSocket

---

## 📝 Contribuição

Contribuições são bem-vindas! Este projeto é educacional e demonstra conceitos avançados de criptografia aplicada.

---

## 📄 Licença

Este projeto está licenciado sob a Licença MIT.

---

## 🎓 Propósito Educacional

Este projeto foi desenvolvido para demonstrar:
- Implementação prática de criptografia híbrida
- Arquitetura de sistemas de comunicação segura
- Uso de APIs criptográficas modernas (Web Crypto API)
- Boas práticas de desenvolvimento seguro

**IMPORTANTE**: Este é um projeto educacional. Para uso em produção, adicione autenticação robusta, gerenciamento de chaves seguro e outras medidas de segurança empresarial.
#   S a f e C h a t C r i p t o  
 