# 豆包本地版：开发文档、技术实现与优化路线

> 适用版本：`1.0.0`
> 最后核对：2026-07-17
> 适用读者：项目维护者、二次开发者、希望学习 Vue 3、LangChain、RAG、LangGraph 与 SSE 的开发者

## 1. 文档目标

本文档描述当前代码真实实现，主要解决以下问题：

1. 如何在本地安装、配置、启动、调试和构建项目。
2. 前端、后端、模型、记忆、RAG、Agent 和本地存储如何协作。
3. HTTP API 与 SSE 事件的具体契约是什么。
4. 如何扩展模型、接口、Agent 工具、文档格式和前端功能。
5. 当前实现有哪些边界、风险和技术债。
6. 后续应按照什么优先级演进到更稳定、可测试、可部署的版本。

本文档会明确区分：

- **当前已实现**：代码中已经存在且可以运行的能力。
- **当前限制**：代码现状与易踩坑点。
- **未来规划**：尚未实现，不应被当作现有功能。

---

## 2. 项目定位

豆包本地版是一个面向个人学习的轻量对话应用，采用 npm Workspaces 管理前后端，核心能力包括：

- Vue 3 三栏聊天界面。
- 多会话创建、切换、删除与本地 JSON 持久化。
- 基于 `fetch + ReadableStream` 的 POST SSE 流式对话。
- Ollama 本地模型与 OpenAI 兼容 API 切换。
- LangChain 对话历史记忆。
- 文本知识库上传、切片、Embedding 和 LanceDB 向量检索。
- LangGraph ReAct Agent。
- 计算器、JavaScript 代码解释器、知识库检索三种 Agent 工具。

当前定位是**单机、单用户、学习演示项目**，不是可直接暴露到公网的生产系统。

### 2.1 当前不包含的能力

- 用户注册、登录、权限与数据隔离。
- 数据库事务、分布式锁和多实例部署。
- 自动化测试、持续集成与发布流水线。
- 完整 Markdown、附件、图片、语音等多模态能力。
- 前端生产静态资源托管。
- 模型请求的服务端取消与完整超时控制。
- 可观测性、审计、限流和费用统计。

---

## 3. 技术栈

| 层次 | 技术 | 当前用途 |
| --- | --- | --- |
| 工程管理 | npm Workspaces | 管理 `server` 和 `web` 两个包 |
| 开发语言 | TypeScript 5.8 | 前后端统一使用严格类型检查 |
| 前端 | Vue 3.5、Vite 6 | SPA、开发服务器和生产构建 |
| 后端 | Node.js、Express 4 | REST API 与 SSE 流式接口 |
| 模型编排 | LangChain | Chat Model、Embedding、Memory |
| Agent | LangGraph | ReAct 多步工具调用 |
| 本地模型 | Ollama | 对话模型与 Embedding |
| 云模型 | OpenAI 兼容 API | 对话模型与 Embedding |
| 向量存储 | LanceDB | 本地文档向量持久化和相似度检索 |
| 数据存储 | JSON 文件 | 会话和知识库元数据 |
| 参数校验 | Zod | Agent 工具输入 Schema |
| 文件上传 | Multer | 内存接收 `.txt`、`.md` 文件 |

### 3.1 TypeScript 与模块规范

根 `tsconfig.base.json` 开启：

- `strict`
- `noImplicitAny`
- `strictNullChecks`
- `noUnusedLocals`
- `noUnusedParameters`
- `forceConsistentCasingInFileNames`

后端使用 `NodeNext + ESM`，因此 TypeScript 源码中的相对导入保留 `.js` 后缀，例如：

```ts
import { config } from "./config/env.js";
```

这是 Node ESM 的正常写法，不应改成 `.ts` 后缀。

---

## 4. 总体架构

```mermaid
flowchart LR
  Browser["浏览器 / Vue 3"] -->|"REST / POST SSE"| Routes["Express routes"]
  Routes --> Services["业务服务层"]
  Services --> Session["会话服务"]
  Services --> Memory["LangChain Memory"]
  Services --> RAG["RAG 服务"]
  Services --> Agent["LangGraph Agent"]
  Services --> Models["模型工厂"]

  Session --> SessionJson[("sessions/*.json")]
  RAG --> VectorStore["LanceDB"]
  RAG --> Models
  Agent --> Models
  Agent --> Tools["Calculator / Code / Retrieval"]
  Tools --> RAG
  VectorStore --> VectorFiles[("data/vectors")]
  Services --> Metadata[("knowledge/metadata.json")]
```

### 4.1 分层职责

| 目录 | 职责 |
| --- | --- |
| `packages/web/src/components` | 展示组件与用户交互 |
| `packages/web/src/composables` | 前端状态与业务流程 |
| `packages/web/src/api` | REST 与 SSE 客户端 |
| `packages/server/src/routes` | HTTP/SSE 协议、参数校验和响应 |
| `packages/server/src/services` | 对话、会话和知识库业务编排 |
| `packages/server/src/models` | Chat Model 与 Embedding 工厂 |
| `packages/server/src/memory` | 会话历史转换为 LangChain Memory |
| `packages/server/src/rag` | 文本切片、向量写入和检索 |
| `packages/server/src/agent` | LangGraph Agent 与工具 |
| `packages/server/src/storage` | JSON 文件读写 |
| `packages/server/src/config` | 环境变量与系统提示词 |
| `data` | 本地运行数据 |

### 4.2 目录结构

```text
local-doubao-chat/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.base.json
├── README.md
├── docs/
│   └── DEVELOPMENT_GUIDE.md
├── data/
│   ├── sessions/
│   ├── knowledge/
│   └── vectors/
└── packages/
    ├── server/
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts
    │       ├── app.ts
    │       ├── agent/
    │       ├── config/
    │       ├── memory/
    │       ├── middleware/
    │       ├── models/
    │       ├── rag/
    │       ├── routes/
    │       ├── services/
    │       ├── storage/
    │       └── types/
    └── web/
        ├── index.html
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        └── src/
            ├── main.ts
            ├── App.vue
            ├── api/
            ├── components/
            ├── composables/
            ├── styles/
            └── types/
```

---

## 5. 本地开发

### 5.1 环境要求

- Node.js `>= 18`，推荐当前 LTS。
- npm `>= 9`。
- 默认模型模式需要安装并运行 Ollama。
- OpenAI 模式需要有效的 API Key，或兼容 OpenAI 协议的服务。

检查环境：

```bash
node --version
npm --version
```

### 5.2 安装依赖

在仓库根目录执行：

```bash
npm install
```

仓库包含 `package-lock.json` 时，CI 或全新环境推荐：

```bash
npm ci
```

不要分别进入两个 workspace 重复安装依赖。

### 5.3 创建环境配置

macOS / Linux：

```bash
cp .env.example .env
```

Windows PowerShell：

```powershell
Copy-Item .env.example .env
```

后端只读取**仓库根目录**的 `.env`。在 `packages/server` 或 `packages/web` 下新建 `.env` 不会被当前代码加载。

### 5.4 使用 Ollama

```bash
ollama serve
ollama pull llama3.2
ollama pull nomic-embed-text
```

对应配置：

```env
MODEL_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
EMBEDDING_PROVIDER=ollama
EMBEDDING_MODEL=nomic-embed-text
```

说明：

- `llama3.2` 用于对话。
- `nomic-embed-text` 用于文档向量化和检索。
- 只进行普通聊天时不会主动使用 Embedding。
- 开启 RAG、上传知识库文档或调用文档检索工具时，Embedding 服务必须可用。

### 5.5 使用 OpenAI 或兼容服务

```env
MODEL_PROVIDER=openai
OPENAI_API_KEY=sk-your-key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
EMBEDDING_PROVIDER=openai
EMBEDDING_MODEL=text-embedding-3-small
```

`MODEL_PROVIDER` 与 `EMBEDDING_PROVIDER` 相互独立，因此可以混合配置，例如：

```env
MODEL_PROVIDER=openai
EMBEDDING_PROVIDER=ollama
```

混合模式要求两个外部服务都可访问。

### 5.6 启动项目

```bash
npm run dev
```

该命令通过 `concurrently` 同时启动：

- 后端：`http://localhost:3001`
- 前端：`http://localhost:5173`

前端开发服务器把 `/api` 代理到 `http://localhost:3001`。

也可以分开启动：

```bash
npm run dev:server
npm run dev:web
```

### 5.7 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 同时启动前后端热更新 |
| `npm run dev:server` | 仅启动 Express + `tsx watch` |
| `npm run dev:web` | 仅启动 Vite |
| `npm run typecheck` | 前后端 TypeScript 类型检查 |
| `npm run build` | 先构建后端，再构建前端 |
| `npm run start` | 仅启动已构建的后端 |
| `npm run preview -w @doubao/web` | 预览前端构建产物 |

### 5.8 推荐开发检查

提交代码前至少执行：

```bash
npm run typecheck
npm run build
```

当前仓库没有自动化测试脚本，因此构建成功不等同于业务行为全部正确。

---

## 6. 环境变量参考

| 变量 | 默认值 | 生效范围 | 说明 |
| --- | --- | --- | --- |
| `PORT` | `3001` | 后端 | Express 监听端口 |
| `NODE_ENV` | `development` | 后端 | 环境标识，当前未用于行为分支 |
| `DATA_DIR` | `./data` | 后端 | 会话、元数据和向量数据根目录 |
| `MODEL_PROVIDER` | `ollama` | 模型 | `openai` 或 `ollama` |
| `OPENAI_API_KEY` | 空字符串 | OpenAI | OpenAI 模式必填 |
| `OPENAI_BASE_URL` | 官方地址 | OpenAI | 支持兼容 OpenAI 的网关 |
| `OPENAI_MODEL` | `gpt-4o-mini` | 对话 | OpenAI 对话模型名 |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama | Ollama 服务地址 |
| `OLLAMA_MODEL` | `llama3.2` | 对话 | Ollama 对话模型名 |
| `EMBEDDING_PROVIDER` | `ollama` | RAG | Embedding 提供商 |
| `EMBEDDING_MODEL` | `nomic-embed-text` | RAG | Embedding 模型名 |
| `RAG_TOP_K` | `4` | RAG | 每次返回的文档片段数 |
| `CHUNK_SIZE` | `800` | 文档处理 | 文本切片目标大小 |
| `CHUNK_OVERLAP` | `150` | 文档处理 | 相邻片段重叠长度 |
| `AGENT_MAX_ITERATIONS` | `6` | Agent | 映射为 LangGraph `recursionLimit` |
| `MODEL_TIMEOUT_MS` | `120000` | OpenAI Chat | 当前未覆盖 Ollama 与 Embedding |

非法的模型提供商值会回退为 `ollama`；非法或非正整数配置会回退到默认值。当前启动过程不会一次性校验所有外部服务和配置，部分问题会在首次请求时才暴露。

---

## 7. 后端启动与应用组装

### 7.1 启动链路

```text
src/index.ts
  └── startServer()
        └── createApp()
              ├── 创建数据目录
              ├── 注册 CORS
              ├── 注册 JSON Body Parser
              ├── 注册 API 路由
              └── 注册全局错误处理
```

关键文件：

- `packages/server/src/index.ts`
- `packages/server/src/app.ts`
- `packages/server/src/config/env.ts`

应用启动时会确保以下目录存在：

```text
data/sessions
data/knowledge
data/vectors
```

### 7.2 Express 中间件

当前配置：

```ts
app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));
```

含义：

- CORS 会反射请求来源，适合本地开发，不适合直接用于公网生产环境。
- JSON 请求体最大 1 MB。
- 知识库上传使用 Multer 单独处理，最大 5 MB。

---

## 8. 核心数据模型与持久化

### 8.1 会话

```ts
interface Session {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}
```

每个会话保存为独立文件：

```text
data/sessions/{sessionId}.json
```

会话列表通过扫描全部 `.json` 文件、逐个反序列化，再按 `updatedAt` 倒序排列。

### 8.2 消息

```ts
interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  createdAt: string;
  streaming?: boolean;
}
```

`streaming` 主要是前端 UI 状态，持久化的服务端消息通常不需要该字段。

### 8.3 知识库元数据

```text
data/knowledge/metadata.json
```

记录文档 ID、文件名、MIME、大小、切片数量和创建时间。上传的原始文件不会落盘。

### 8.4 向量数据

LanceDB 数据保存在：

```text
data/vectors
```

表名为 `knowledge_vectors`，每条记录包含：

- 向量记录 ID。
- 文档 ID。
- 来源文件名。
- 文本片段。
- Embedding 向量。

### 8.5 当前文件存储特性

优点：

- 零数据库配置。
- 文件可直接查看和备份。
- 适合个人学习和少量数据。

限制：

- 没有事务和文件锁。
- 并发读改写可能丢失更新。
- `writeFile` 不是原子替换，进程异常可能留下不完整文件。
- JSON 读取函数会把读取或解析异常统一回退为默认值，可能掩盖文件损坏。
- 会话数量增长后，列表接口需要扫描和解析所有会话文件。

---

## 9. 会话与普通对话实现

### 9.1 会话 CRUD

`SessionService` 负责：

- 获取会话列表。
- 创建会话。
- 获取会话详情。
- 追加消息。
- 更新标题。
- 删除会话。

新会话默认标题是“新对话”。第一次完整问答后，如果标题仍为“新对话”，服务端会取首条用户消息前 20 个字符作为标题。

### 9.2 普通流式对话链路

```mermaid
sequenceDiagram
  participant UI as Vue useChat
  participant API as POST /api/chat/stream
  participant Chat as ChatService
  participant Store as SessionService
  participant RAG as RagService
  participant Model as Chat Model

  UI->>API: sessionId + message + options
  API->>Chat: streamChat()
  Chat->>Store: 读取会话
  Chat->>Store: 保存用户消息
  Chat->>Chat: 从旧会话消息恢复 Memory
  opt useRag = true
    Chat->>RAG: 检索相关片段
    RAG-->>Chat: 格式化上下文
  end
  Chat->>Model: stream(messages)
  loop 每个模型分块
    Model-->>Chat: chunk
    Chat-->>UI: SSE token
  end
  Chat->>Store: 保存助手消息
  Chat->>Store: 必要时更新会话标题
  Chat-->>UI: session_title
  Chat-->>UI: done
```

### 9.3 为什么先读取会话再保存用户消息

`ChatService` 先读取原会话，再把当前用户消息持久化，随后使用读取到的旧 `session.messages` 恢复 Memory，最后把本轮用户输入单独附加到模型消息。

这样可避免当前用户消息在模型上下文中出现两次。调整这段代码时必须保留这一语义。

### 9.4 模型消息组成

普通模式下，发送给模型的消息顺序是：

```text
SystemMessage(SYSTEM_PROMPT)
[可选] SystemMessage(RAG 上下文)
历史 user / assistant 消息
HumanMessage(当前用户输入)
```

Memory 从 JSON 会话恢复，但目前只加载 `user` 和 `assistant` 角色，忽略 `system` 与 `tool`。

---

## 10. SSE 流式协议

### 10.1 为什么使用 fetch 而不是 EventSource

浏览器原生 `EventSource` 主要用于 GET。聊天接口需要 POST JSON 请求体，因此前端使用：

```text
fetch POST
  → Response.body.getReader()
  → TextDecoder
  → 按行解析 data: JSON
```

### 10.2 响应头

后端 `SseWriter` 设置：

```http
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
X-Accel-Buffering: no
```

每 15 秒发送一次注释心跳：

```text
: ping
```

### 10.3 事件格式

服务端没有使用 SSE 的 `event:` 字段，而是统一发送：

```text
data: {"type":"token","content":"你"}

```

前端根据 JSON 中的 `type` 分发处理。

### 10.4 事件类型

| `type` | 关键字段 | 说明 |
| --- | --- | --- |
| `token` | `content`, `messageId?` | 普通模式为增量分块；Agent 模式通常是完整 AI 消息块 |
| `tool_start` | `toolName`, `content` | Agent 开始调用工具，`content` 是参数 JSON |
| `tool_end` | `toolName`, `toolResult` | Agent 工具执行完成 |
| `session_title` | `sessionId`, `title` | 自动标题已持久化 |
| `done` | `messageId`, `content` | 生成成功，包含完整回答 |
| `error` | `messageId?`, `error` | 生成失败 |

### 10.5 前端合并策略

- 普通模式：`msg.content += event.content`。
- Agent 模式：`msg.content = event.content`。
- 收到 `done`：使用 `done.content` 覆盖最终内容。
- `tool_start` / `tool_end`：在气泡内追加工具状态文字。
- `session_title`：只更新前端会话列表；服务端标题已经在事件发送前持久化。

### 10.6 当前取消语义

“停止生成”会调用前端 `AbortController.abort()`，停止浏览器继续读取响应。

当前服务端没有把客户端断开转换为模型 `AbortSignal`，因此模型可能继续生成并把完整答案写入会话。用户重新进入会话后，可能看到停止按钮之后仍由服务端完成的回答。

---

## 11. 模型工厂

`ChatModelFactory` 屏蔽 OpenAI 与 Ollama 差异，暴露：

- `createChatModel()`
- `createEmbeddingModel()`
- `getModelInfo()`

### 11.1 Chat Model

OpenAI 模式：

- 支持自定义 `baseURL`。
- `temperature = 0.7`。
- 开启 streaming。
- 使用 `MODEL_TIMEOUT_MS`。
- API Key 在首次创建模型时检查。

当前 `AgentGraphService` 是模块级单例，并在构造时创建 Chat Model。因此选择 OpenAI 且 API Key 为空时，校验通常会在服务启动导入模块时触发；网络连通性和 Key 是否真正有效仍要等到实际模型请求时才能确认。`.env.example` 中的占位值 `sk-your-api-key-here` 不是空字符串，必须替换，不能依赖空值校验发现它无效。

Ollama 模式：

- 使用 `OLLAMA_BASE_URL` 与 `OLLAMA_MODEL`。
- `temperature = 0.7`。
- 当前没有显式应用 `MODEL_TIMEOUT_MS`。

### 11.2 Embedding

Embedding 提供商由 `EMBEDDING_PROVIDER` 独立选择。Chat 与 Embedding 模型可以来自不同服务。

注意：

- 切换 Embedding 模型后，历史向量维度可能与新模型不一致。
- 当前没有向量库版本、模型签名或自动重建机制。
- 正式切换 Embedding 模型前，应备份并重建 `data/vectors`。

---

## 12. RAG 技术实现

RAG 包含“文档写入”和“查询检索”两条链路。

### 12.1 文档写入链路

```mermaid
flowchart LR
  Upload["上传 .txt / .md"] --> Multer["Multer 内存存储"]
  Multer --> Decode["UTF-8 解码"]
  Decode --> Split["递归文本切片"]
  Split --> Embed["逐片段生成 Embedding"]
  Embed --> Lance["写入 LanceDB"]
  Lance --> Meta["追加 metadata.json"]
```

当前约束：

- multipart 字段名必须是 `file`。
- 文件上限 5 MB。
- 仅支持 `.txt` 和 `.md`。
- 文件内容按 UTF-8 解码。
- 空文件会被拒绝。
- 原始文件不落盘。

### 12.2 文本切片

使用 `RecursiveCharacterTextSplitter`，默认：

```text
chunkSize = 800
chunkOverlap = 150
```

分隔符优先级：

```text
\n\n → \n → 。 → ！ → ？ → ； → 空格 → 字符
```

这让中文文档优先按段落和句子边界切分。

### 12.3 向量写入

每个片段依次执行 `embedQuery`，然后写入：

```ts
{
  id: `${documentId}_${index}`,
  documentId,
  source,
  content,
  vector
}
```

当前是串行向量化，优点是实现简单，缺点是大文档处理速度较慢。

### 12.4 查询检索

1. 对用户问题生成 Embedding。
2. 在 LanceDB 执行向量搜索。
3. 取 `RAG_TOP_K` 条结果。
4. 将距离转换为展示分数：

```text
score = 1 / (1 + distance)
```

5. 格式化为模型上下文：

```text
[片段 1] 来源：example.md（相关度：88.5%）
片段正文
```

该分数是对距离的简单变换，不是严格概率。

### 12.5 普通 RAG 与 Agent 检索的区别

- 普通模式且 `useRag=true`：服务端在调用模型前自动检索，并把结果注入 SystemMessage。
- Agent 模式：Agent 可自主调用 `document_retrieval` 工具。
- 当 `useAgent=true` 且 `useRag=true` 时，当前代码会先执行一次普通检索，但生成的 `ragContext` 没有传入 Agent；Agent 仍需自行调用检索工具。这会产生无效的额外 Embedding/检索开销。

---

## 13. Agent 技术实现

### 13.1 执行模型

Agent 使用 LangGraph 的 `createReactAgent`：

```text
理解问题
  → 判断是否调用工具
  → 执行工具
  → 读取工具结果
  → 继续推理
  → 输出最终回答
```

`AGENT_MAX_ITERATIONS` 被传给 `recursionLimit`，用于限制 Agent 图的最大递归步数。

### 13.2 内置工具

#### calculator

- 输入：数学表达式。
- 仅保留数字、常见运算符、括号、百分号和空白。
- 通过 `new Function` 计算。
- 拒绝非数值和无限结果。

#### code_interpreter

- 执行 JavaScript。
- 使用 Node.js `vm`。
- 运行超时 5 秒。
- 暴露 `console.log` 与部分基础内置对象。
- 不主动暴露 `require`、`fs` 和 `process`。

重要：Node.js `vm` 不是面向不可信代码的强安全隔离。该工具只能用于本地学习环境。若开放给多用户，必须迁移到独立进程、容器或专用沙箱服务，并增加 CPU、内存、网络和文件系统限制。

#### document_retrieval

- 接收查询文本。
- 调用 RAG 检索。
- 返回格式化知识库片段。
- 是否调用由 Agent 自主决定。

### 13.3 Agent 流式现状

LangGraph 当前按节点结果遍历消息。AI 消息通常是整块返回，不是模型 token 级流式。

代码中使用：

```ts
fullContent = text;
```

这意味着存在多段最终 AI 输出时，只保留最后一段。后续应改为基于事件 ID 去重并正确聚合，或使用 LangGraph `streamEvents` 获取模型级流式事件。

---

## 14. 前端架构

### 14.1 组件树

```text
App.vue
├── SessionList.vue
├── ChatWindow.vue
│   └── MessageBubble.vue
└── KnowledgePanel.vue
```

项目当前没有 Vue Router 和 Pinia。`App.vue` 通过三个 composable 获取状态，再通过 props 和 emits 协调组件。

### 14.2 App.vue

职责：

- 启动时检查后端健康状态。
- 并行加载会话和知识库。
- 没有会话时自动创建。
- 监听当前会话 ID 并加载消息。
- 协调发送消息、停止生成和自动标题更新。
- 合并聊天与知识库错误，显示全局 Toast。

### 14.3 useSessions

维护：

- `sessions`
- `currentSessionId`
- `loading`
- `error`

行为：

- 列表默认选择第一条会话。
- 新会话插入列表首位并自动选中。
- 删除当前会话后选择剩余第一条。
- 自动标题事件只更新本地对象。

### 14.4 useChat

维护：

- `messages`
- `isStreaming`
- `error`
- `useRag`，默认 `false`，避免未配置可用 Embedding 服务时阻断普通聊天
- `useAgent`，默认 `false`
- 当前 `AbortController`

发送前会先在浏览器生成用户消息与助手占位消息。后端会生成并持久化另一组 UUID，因此流式期间的前端消息 ID 与刷新后从服务端加载的 ID 不一致。

### 14.5 useKnowledge

维护：

- 文档列表。
- 上传状态。
- 知识库错误。

上传成功后把新文档插入列表首位；删除成功后从本地列表移除。

### 14.6 API 客户端

`packages/web/src/api/client.ts` 包含：

- 通用 JSON `request<T>()`。
- 会话 API。
- 知识库 API。
- 健康检查。
- SSE 流读取和解析。

`BASE_URL` 当前硬编码为 `/api`。开发环境依赖 Vite 代理，生产环境必须提供同域 `/api` 反向代理，或改造为 `VITE_API_BASE_URL`。

### 14.7 消息渲染

`MessageBubble.vue` 实现了简易 Markdown：

- HTML 特殊字符转义。
- 围栏代码块。
- 行内代码。
- 换行。

当前不支持完整 CommonMark、标题、列表、链接、表格和代码高亮。虽然先进行 HTML 转义降低了直接 XSS 风险，但复杂 Markdown 需求应使用成熟解析器并配合 HTML 消毒。

---

## 15. API 契约

### 15.1 REST 统一响应

成功：

```json
{
  "success": true,
  "data": {}
}
```

失败：

```json
{
  "success": false,
  "error": "错误信息"
}
```

删除接口成功时可能只有：

```json
{
  "success": true
}
```

### 15.2 接口清单

| 方法 | 路径 | 状态码 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/health` | 200 | 后端状态与当前模型配置 |
| GET | `/api/sessions` | 200 | 获取全部会话，当前包含完整消息 |
| POST | `/api/sessions` | 201 | 创建会话 |
| GET | `/api/sessions/:id` | 200 / 404 | 获取会话详情 |
| PATCH | `/api/sessions/:id` | 200 / 400 | 更新会话标题 |
| DELETE | `/api/sessions/:id` | 200 | 删除会话 |
| POST | `/api/chat/stream` | 200 / 400 | SSE 流式聊天 |
| GET | `/api/knowledge` | 200 | 获取知识库文档元数据 |
| POST | `/api/knowledge/upload` | 201 | 上传并向量化文档 |
| DELETE | `/api/knowledge/:id` | 200 | 删除元数据和向量 |

### 15.3 健康检查

请求：

```http
GET /api/health
```

响应数据：

```json
{
  "status": "ok",
  "timestamp": "2026-07-17T00:00:00.000Z",
  "model": "llama3.2",
  "provider": "ollama",
  "embeddingModel": "nomic-embed-text",
  "embeddingProvider": "ollama"
}
```

当前健康检查只说明 Express 正常运行并返回配置，不会主动验证 Ollama、OpenAI 或 LanceDB 是否可用。

### 15.4 创建会话

```http
POST /api/sessions
Content-Type: application/json
```

请求体：

```json
{
  "title": "可选标题"
}
```

### 15.5 更新标题

```http
PATCH /api/sessions/{id}
Content-Type: application/json
```

```json
{
  "title": "新标题"
}
```

标题去除首尾空白后不能为空。

### 15.6 流式聊天

```http
POST /api/chat/stream
Content-Type: application/json
Accept: text/event-stream
```

```json
{
  "sessionId": "uuid",
  "message": "用户问题",
  "useRag": true,
  "useAgent": false
}
```

`sessionId` 与非空 `message` 必填。`useRag`、`useAgent` 缺省为 `false`，但当前前端会始终显式传递。

### 15.7 上传知识库文档

```http
POST /api/knowledge/upload
Content-Type: multipart/form-data
```

字段：

```text
file=<txt 或 md 文件>
```

限制：

- 最大 5 MB。
- 仅根据文件扩展名允许 `.txt`、`.md`。
- 文本按 UTF-8 读取。

---

## 16. 错误处理

### 16.1 REST 错误

- `AppError` 携带 HTTP 状态码。
- `asyncHandler` 把异步路由异常传给 Express。
- 全局 `errorHandler` 输出统一 JSON。
- 未分类异常返回 500，并在控制台输出 `[Error]`。

### 16.2 对话错误友好化

`ChatService.formatError()` 对以下情况进行转换：

- 模型超时。
- API Key 无效。
- Ollama 无法连接。
- 向量库异常。
- API 频率限制。

### 16.3 当前重复错误事件风险

`ChatService` 捕获异常后先发送一次 `error` 事件，再重新抛出；路由层捕获后可能再次发送 `error`。前端可能收到重复错误事件。

推荐只保留一层 SSE 错误发送职责：

- 服务层只抛业务错误，路由统一转换；或
- 服务层发送事件后不再由路由重复发送。

---

## 17. 调试指南

### 17.1 后端无法连接

检查：

```bash
npm run dev:server
```

访问：

```text
http://localhost:3001/api/health
```

若前端显示“后端未连接”，检查 3001 端口占用和 Vite 代理配置。

### 17.2 Ollama 无法连接

```bash
ollama serve
ollama list
```

确认 `.env` 中模型名已经下载，且 `OLLAMA_BASE_URL` 可访问。

### 17.3 普通聊天成功但 RAG 失败

普通聊天模型与 Embedding 是两套配置。检查：

- `EMBEDDING_PROVIDER`
- `EMBEDDING_MODEL`
- Embedding 模型是否已下载。
- `data/vectors` 是否与当前 Embedding 模型维度兼容。

### 17.4 SSE 调试

在浏览器开发者工具中：

1. 打开 Network。
2. 找到 `/api/chat/stream`。
3. 查看 Response 是否持续出现 `data: {...}`。
4. 检查是否收到 `done` 或 `error`。

命令行可使用支持不缓冲输出的客户端：

```bash
curl -N -X POST http://localhost:3001/api/chat/stream \
  -H "Content-Type: application/json" \
  -d "{\"sessionId\":\"会话ID\",\"message\":\"你好\",\"useRag\":false,\"useAgent\":false}"
```

### 17.5 知识库上传失败

确认：

- 文件扩展名为 `.txt` 或 `.md`。
- 文件小于 5 MB。
- 文件是 UTF-8 文本且非空。
- Embedding 服务可用。
- `data` 目录有写权限。

### 17.6 类型检查通过但运行失败

TypeScript 只验证静态类型，无法验证：

- 外部模型服务是否可访问。
- API Key 是否有效。
- Embedding 维度是否匹配。
- LanceDB 本地文件是否损坏。
- SSE 是否被反向代理缓冲。

---

## 18. 扩展开发指南

### 18.1 新增 REST 接口

建议步骤：

1. 在 `packages/server/src/types` 定义请求和响应类型。
2. 在 `services` 编写业务逻辑。
3. 在 `routes` 只处理协议、校验和状态码。
4. 在 `app.ts` 注册路由。
5. 在 `packages/web/src/api/client.ts` 增加客户端方法。
6. 在前端 composable 中管理状态和错误。
7. 补充本文档和自动化测试。

不要把复杂业务逻辑直接写进 Express 路由。

### 18.2 新增 Agent 工具

1. 在 `packages/server/src/agent/tools` 新建工具文件。
2. 使用 `DynamicStructuredTool`。
3. 使用 Zod 定义严格输入。
4. 给工具设置清晰、可判定的描述。
5. 在 `AgentGraphService.createAgent()` 注册工具。
6. 测试正常、异常、超时和恶意输入。
7. 对文件、网络、命令执行类工具实施真正的隔离和权限控制。

工具描述会影响模型是否选择该工具，应避免模糊或互相重叠。

### 18.3 新增模型提供商

1. 扩展 `ModelProvider` 类型。
2. 在配置层增加环境变量和校验。
3. 在 `ChatModelFactory` 实现 Chat Model。
4. 如支持 RAG，实现 Embedding。
5. 明确 streaming、timeout、重试和错误映射。
6. 更新 `/api/health` 返回信息。
7. 增加最小连通性测试。

如果只支持对话、不支持 Embedding，应在配置和 UI 中阻止用户误开 RAG。

### 18.4 新增文档格式

建议不要直接把 PDF、Word 二进制内容转 UTF-8。应增加解析层：

```text
上传
  → 类型与大小校验
  → 格式解析
  → 文本清洗
  → 元数据提取
  → 切片
  → 批量 Embedding
  → 向量写入
```

可选解析器：

- PDF：`pdf-parse` 或专用解析服务。
- DOCX：`mammoth`。
- HTML：正文抽取后再清洗。

同时应记录页码、章节、标题等元数据，以支持回答引用来源。

### 18.5 新增前端页面或复杂状态

当前单页结构适合小项目。出现以下需求时建议引入 Vue Router 与 Pinia：

- 设置页。
- 模型管理页。
- 独立知识库空间。
- 用户登录。
- 多个页面共享会话状态。
- 缓存、分页和复杂乐观更新。

### 18.6 修改前后端契约

当前前后端类型各自维护，修改时必须同步：

- `packages/server/src/types/index.ts`
- `packages/web/src/types/index.ts`
- `packages/web/src/api/client.ts`
- 对应路由与 composable
- 本文档

更稳妥的未来方案是建立 `packages/shared`，共享 DTO、Zod Schema 和 SSE 事件类型。

---

## 19. 构建与部署现状

### 19.1 构建输出

```bash
npm run build
```

输出：

- 后端：`packages/server/dist`
- 前端：`packages/web/dist`

### 19.2 当前生产启动行为

```bash
npm run start
```

只会执行：

```text
node packages/server/dist/index.js
```

后端当前没有通过 `express.static` 托管 `packages/web/dist`，所以仅执行 `start` 不会提供网页。

### 19.3 推荐部署方式

方案一：Nginx / Caddy

```text
/                 → packages/web/dist
/api/*            → http://server:3001
SSE               → 关闭代理缓冲，增加读取超时
```

方案二：Express 一体化

- 生产环境托管 `web/dist`。
- `/api` 保留为后端路由。
- SPA 未命中路由回退到 `index.html`。

方案三：前后端独立部署

- 前端支持 `VITE_API_BASE_URL`。
- 后端收紧 CORS 白名单。
- 正确配置 HTTPS、认证和 SSE 代理。

### 19.4 数据备份

至少备份：

```text
data/sessions
data/knowledge/metadata.json
data/vectors
```

向量数据与元数据应作为同一备份单元。切换 Embedding 模型时建议整体重建向量库。

---

## 20. 当前限制与技术债

### 20.1 可靠性

1. 客户端停止生成不会取消服务端模型调用。
2. JSON 写入没有锁和原子替换。
3. 会话并发消息可能发生读改写覆盖。
4. 知识库“向量写入 + 元数据写入”没有事务。
5. SSE 异常可能重复发送 `error`。
6. Agent 多段 AI 内容可能只保留最后一段。
7. Ollama 与 Embedding 没有统一超时。

### 20.2 性能

1. 会话列表返回完整 `messages[]`，数据量会持续增长。
2. 会话列表每次扫描和解析所有 JSON。
3. 文档片段逐条串行 Embedding。
4. 没有分页、缓存、索引和压缩。
5. 前端消息量大时没有虚拟列表。
6. 同时开启 Agent 和 RAG 会执行一次未被 Agent 使用的预检索。

### 20.3 安全

1. 无认证、鉴权和租户隔离。
2. CORS 范围过宽。
3. 无限流、请求审计和滥用保护。
4. `code_interpreter` 的 `vm` 不是强安全边界。
5. 上传只检查扩展名，未做内容嗅探和恶意文件检测。
6. 向量删除条件通过字符串拼接构造。
7. 路径参数没有统一 UUID Schema 校验。
8. 知识库内容可能包含提示注入文本。

### 20.4 可维护性

1. 前后端类型重复。
2. `SessionService` 与 `KnowledgeService` 共置在同一文件。
3. `JsonStore<T>` 已定义但实际业务主要使用函数式读写。
4. 环境变量没有集中 Schema 校验。
5. 没有日志级别、请求 ID 和结构化日志。
6. 没有单元、集成和端到端测试。
7. README 与代码接口容易发生漂移。

### 20.5 用户体验

1. Agent 与 RAG 开关语义不直观。
2. Agent 不是 token 级流式。
3. 停止生成语义与用户预期不一致。
4. Markdown 功能有限。
5. 上传没有真实进度、队列、取消和重试。
6. 删除和部分会话操作缺少统一错误反馈。
7. 暂无响应式移动端布局、暗色主题和无障碍完善。

---

## 21. 未来优化路线

路线按风险与依赖排序。应先解决数据安全、取消语义和测试，再扩展高级 AI 功能。

### 阶段 P0：稳定性基线

目标：确保单机模式下不丢数据、错误可诊断、停止生成行为可信。

建议任务：

1. 为聊天请求创建服务端 `AbortController`。
2. 客户端断开时向 Chat Model、Embedding 和 Agent 传播 `AbortSignal`。
3. 明确取消后是否保存部分回答，并统一产品语义。
4. 消除重复 SSE `error` 事件。
5. 修复 Agent 内容聚合。
6. JSON 写入改为“临时文件 + 原子重命名”。
7. 为同一会话增加串行写队列或互斥锁。
8. 增加 UUID、标题长度、消息长度和文件名校验。
9. 健康检查增加 Ollama/OpenAI 与向量库就绪探测。
10. 统一模型、Embedding 和 Agent 超时。

验收标准：

- 连续取消生成不会产生悬挂请求。
- 同一会话并发请求不会损坏 JSON。
- 每个失败请求只产生一个终态错误。
- 外部依赖不可用时健康接口能区分“进程存活”和“服务就绪”。

### 阶段 P1：测试与契约治理

目标：让重构和新增功能可验证，避免前后端契约漂移。

建议任务：

1. 新增 `packages/shared`。
2. 共享 DTO、SSE 事件、枚举和 Zod Schema。
3. 使用 Vitest 建立单元测试。
4. 使用 Supertest 测试 REST 与 SSE 路由。
5. 使用 Playwright 覆盖创建会话、流式聊天、停止生成和上传文档。
6. 为模型层提供 Fake Model，避免测试依赖真实 API。
7. 建立 GitHub Actions：安装、类型检查、测试、构建。
8. 生成 OpenAPI 文档，SSE 协议单独维护事件 Schema。
9. 增加 ESLint、Prettier 和提交前检查。

验收标准：

- 核心服务具有可重复的离线测试。
- Pull Request 自动执行类型检查、测试和构建。
- 前端无法编译使用服务端未定义的事件类型。

### 阶段 P2：存储与性能

目标：支撑更多会话、更大知识库和可恢复的数据操作。

建议任务：

1. 用 SQLite 替代会话与元数据 JSON。
2. 会话列表只返回摘要，消息详情分页加载。
3. 为消息增加游标分页与索引。
4. Embedding 改为批处理并限制并发。
5. 上传任务异步化，提供任务进度和失败重试。
6. 文档与向量写入使用可补偿事务。
7. 记录 Embedding 提供商、模型、维度和索引版本。
8. 增加向量库重建命令。
9. 前端长会话使用虚拟列表。
10. 对重复查询增加受控缓存。

验收标准：

- 上千会话时列表接口仍只返回轻量摘要。
- 文档处理中断后可以重试或回滚。
- 切换 Embedding 模型时可以显式迁移，而不是静默破坏索引。

### 阶段 P3：生产部署与安全

目标：具备受控的局域网或公网部署基础。

建议任务：

1. 增加用户认证和会话鉴权。
2. 所有数据按用户或工作区隔离。
3. CORS 改为配置化白名单。
4. 增加限流、消息长度限制、上传配额和审计日志。
5. API Key 使用部署平台 Secret，不写入镜像和日志。
6. 代码执行迁移到容器或专用沙箱，默认关闭。
7. 对知识库内容实施提示注入防护和来源标记。
8. 增加安全响应头与 HTTPS。
9. 提供 Dockerfile、Compose 与反向代理示例。
10. 增加优雅关闭、数据迁移、备份与恢复命令。
11. 使用结构化日志、请求 ID、指标和错误追踪。

验收标准：

- 未授权用户无法访问任何会话和知识库。
- Agent 工具具有最小权限与可审计执行记录。
- 服务升级和重启不会损坏数据或丢失进行中的任务状态。

### 阶段 P4：RAG 质量

目标：让回答引用更准确、可解释、可评估。

建议任务：

1. 支持 PDF、DOCX、HTML 和网页正文。
2. 保存页码、标题、章节和段落位置。
3. 增加关键词检索与向量检索的混合召回。
4. 增加 Reranker。
5. 根据查询动态调整 Top-K。
6. 回答中输出可点击引用和原文片段。
7. 对重复片段去重并控制上下文预算。
8. 增加文档级权限和知识库空间。
9. 建立 RAG 评测集，跟踪召回率、忠实度和引用准确率。
10. 防止知识库提示注入覆盖系统指令。

验收标准：

- 每个知识型回答可追溯到具体文档位置。
- RAG 质量可以通过固定评测集量化，而非只靠人工感受。

### 阶段 P5：Agent 与产品体验

目标：提供可控、透明、真正流式的智能助手体验。

建议任务：

1. 改用 LangGraph `streamEvents` 实现 token 级 Agent 流式。
2. 工具调用在 UI 中结构化展示参数、结果、耗时与状态。
3. 统一 Agent 与 RAG 开关语义。
4. 增加工具权限开关与单次确认。
5. 增加网页检索工具。
6. 增加会话编辑、重新生成、分支和导出。
7. 增加完整 Markdown、代码高亮与复制。
8. 增加暗色主题、移动端布局与无障碍支持。
9. 增加多模型选择、参数设置和模型可用性展示。
10. 增加上下文窗口管理与历史摘要，避免长会话无限增长。

验收标准：

- 用户能看懂 Agent 正在做什么并控制高风险工具。
- 长会话不会因上下文无限增长而显著退化。
- “停止生成”能在前后端和模型层形成一致终态。

---

## 22. 推荐的下一次迭代

如果只安排一次聚焦迭代，建议按以下顺序实施：

1. 修复 SSE 重复错误。
2. 实现服务端取消传播。
3. 修复 Agent 内容聚合和真正流式。
4. 解决 Agent + RAG 无效预检索。
5. 会话写入改为原子写和单会话串行队列。
6. 抽取 `packages/shared`。
7. 为 ChatService、SessionService、SSE 路由增加测试。
8. 建立 GitHub Actions。
9. 补齐生产静态资源和 `/api` 代理部署方案。

这一顺序优先修复用户可感知的错误和数据风险，再提升可维护性与部署能力。

---

## 23. 质量门禁建议

未来每次变更建议满足：

- TypeScript 类型检查通过。
- 前后端生产构建通过。
- 核心单元测试通过。
- API 契约测试通过。
- SSE 成功、异常、取消三条路径均有测试。
- 新增环境变量同步更新 `.env.example` 和本文档。
- 新增接口同步更新共享 Schema 和 OpenAPI。
- 新增 Agent 工具完成安全评审。
- 数据结构变更包含迁移与回滚说明。
- 不提交 `.env`、API Key、会话数据和本地向量数据。

---

## 24. 源码导航

| 主题 | 关键文件 |
| --- | --- |
| 后端入口 | `packages/server/src/index.ts` |
| Express 组装 | `packages/server/src/app.ts` |
| 环境变量 | `packages/server/src/config/env.ts` |
| 系统提示词 | `packages/server/src/config/system-prompt.ts` |
| 模型工厂 | `packages/server/src/models/chat-model.ts` |
| 聊天编排 | `packages/server/src/services/chat-service.ts` |
| 会话与知识库 | `packages/server/src/services/session-service.ts` |
| Memory | `packages/server/src/memory/conversation-memory.ts` |
| RAG 服务 | `packages/server/src/rag/rag-service.ts` |
| 文本切片 | `packages/server/src/rag/text-splitter.ts` |
| 向量存储 | `packages/server/src/rag/vector-store.ts` |
| Agent 图 | `packages/server/src/agent/agent-graph.ts` |
| Agent 工具 | `packages/server/src/agent/tools` |
| SSE 写入 | `packages/server/src/routes/sse.ts` |
| API 路由 | `packages/server/src/routes` |
| JSON 存储 | `packages/server/src/storage/json-store.ts` |
| 后端类型 | `packages/server/src/types/index.ts` |
| 前端根组件 | `packages/web/src/App.vue` |
| API 客户端 | `packages/web/src/api/client.ts` |
| 聊天状态 | `packages/web/src/composables/useChat.ts` |
| 会话状态 | `packages/web/src/composables/useSessions.ts` |
| 知识库状态 | `packages/web/src/composables/useKnowledge.ts` |
| 消息渲染 | `packages/web/src/components/MessageBubble.vue` |
| Vite 配置 | `packages/web/vite.config.ts` |

---

## 25. 维护原则

1. 路由层保持轻量，业务逻辑放入服务层。
2. 模型、存储和外部服务通过可替换接口隔离。
3. 所有长任务必须支持超时、取消和可观测状态。
4. 先定义契约和错误语义，再修改前后端。
5. 用户数据写入必须原子化，迁移必须可回滚。
6. Agent 工具默认最小权限，高风险能力默认关闭。
7. RAG 结果必须可追溯，质量必须可评测。
8. 优先解决可靠性和安全问题，再增加功能数量。
