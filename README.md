# 豆包本地版 (local-doubao-chat)

轻量化本地类豆包对话应用，专为个人学习设计。基于 TypeScript + LangChain + Vue3 构建，支持流式对话、RAG 知识库、Agent 工具调用。

## 功能特性

| 功能 | 说明 |
|------|------|
| 多会话管理 | 新建/删除/切换对话，JSON 本地持久化 |
| 流式对话 | SSE 长连接，逐字打字效果 |
| 上下文记忆 | LangChain BufferMemory 自动携带历史 |
| RAG 知识库 | 上传 txt/md → 切片向量化 → LanceDB 检索增强 |
| 模型切换 | 一键切换 Ollama 本地 / OpenAI API |
| Agent 工具 | LangGraph 实现计算器、代码解释器、文档检索 |
| 三栏布局 | 左侧会话列表、中间聊天、右侧知识库 |

## 深入开发文档

完整的本地开发流程、前后端架构、对话与 SSE 链路、RAG/Agent 实现、API 契约、已知限制和分阶段优化路线，请阅读：

- [开发文档、技术实现与优化路线](docs/DEVELOPMENT_GUIDE.md)

## 目录结构

```
local-doubao-chat/
├── package.json                 # Monorepo 根配置
├── tsconfig.base.json           # 共享 TS 配置
├── .env.example                 # 环境变量模板
├── .env                         # 实际配置（需自行创建）
├── README.md
├── data/                        # 本地数据存储
│   ├── sessions/                # 会话 JSON 文件
│   ├── knowledge/               # 知识库元数据
│   └── vectors/                 # LanceDB 向量数据
└── packages/
    ├── server/                  # Node.js 后端
    │   └── src/
    │       ├── index.ts         # 入口
    │       ├── app.ts           # Express 应用
    │       ├── config/          # 环境配置 & 系统提示词
    │       ├── types/           # 全量类型定义
    │       ├── storage/         # JSON 文件存储
    │       ├── models/          # 模型层（OpenAI/Ollama）
    │       ├── memory/          # 记忆层（BufferMemory）
    │       ├── rag/             # RAG 检索层（LanceDB）
    │       ├── agent/           # Agent 层（LangGraph）
    │       ├── services/        # 业务服务层
    │       ├── routes/          # 路由 & SSE 接口
    │       └── middleware/      # 错误处理
    └── web/                     # Vue3 前端
        └── src/
            ├── App.vue          # 三栏主布局
            ├── api/             # API 客户端
            ├── composables/     # 组合式函数
            ├── components/      # UI 组件
            └── types/           # 前端类型
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9（或 pnpm/yarn）
- [Ollama](https://ollama.com/)（本地模型，推荐）

### 1. 安装依赖

```bash
cd local-doubao-chat
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

默认使用 Ollama 本地模型，无需 API Key。

### 3. 部署 Ollama（推荐）

```bash
# 安装 Ollama：https://ollama.com/download

# 启动服务（通常安装后自动运行）
ollama serve

# 拉取对话模型
ollama pull llama3.2

# 拉取 Embedding 模型（RAG 必需）
ollama pull nomic-embed-text
```

### 4. 启动开发服务

```bash
# 同时启动后端 (3001) + 前端 (5173)
npm run dev
```

浏览器访问：http://localhost:5173

### 5. 切换到 OpenAI API

编辑 `.env`：

```env
MODEL_PROVIDER=openai
EMBEDDING_PROVIDER=openai
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini
EMBEDDING_MODEL=text-embedding-3-small
```

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查 & 模型信息 |
| GET | `/api/sessions` | 获取会话列表 |
| POST | `/api/sessions` | 新建会话 |
| GET | `/api/sessions/:id` | 获取会话详情 |
| PATCH | `/api/sessions/:id` | 更新会话标题 |
| DELETE | `/api/sessions/:id` | 删除会话 |
| POST | `/api/chat/stream` | SSE 流式对话 |
| GET | `/api/knowledge` | 知识库文档列表 |
| POST | `/api/knowledge/upload` | 上传文档 |
| DELETE | `/api/knowledge/:id` | 删除文档 |

### SSE 流式对话请求体

```json
{
  "sessionId": "uuid",
  "message": "你好",
  "useRag": true,
  "useAgent": false
}
```

### SSE 事件类型

- `token` — 逐字输出
- `tool_start` / `tool_end` — Agent 工具调用
- `session_title` — 自动生成的会话标题
- `done` — 生成完成
- `error` — 错误信息

## 架构分层

```
前端 Vue3
    ↓ HTTP / SSE
接口控制层 (routes/)
    ↓
业务服务层 (services/)
    ↓
┌─────────┬──────────┬──────────┬─────────┐
│ 模型层   │ 记忆层    │ RAG 层   │ Agent层  │
│ models/ │ memory/  │ rag/     │ agent/  │
└─────────┴──────────┴──────────┴─────────┘
    ↓
持久化层 (storage/ + data/)
```

## 内置系统提示词

系统提示词位于 `packages/server/src/config/system-prompt.ts`，定义了助手角色、能力边界和回答规范。普通对话使用 `SYSTEM_PROMPT`，Agent 模式使用 `AGENT_SYSTEM_PROMPT`。

## 常见扩展方向

### 1. 文件上传优化
- 支持 PDF/Word 解析（`pdf-parse`、`mammoth`）
- 大文件分片上传 + 进度条
- 上传队列与并发控制

### 2. 多模态图片输入
- 集成 GPT-4o / LLaVA 视觉模型
- 前端图片预览 + Base64 传输
- LanceDB 存储图片 Embedding

### 3. 网页检索工具
- 新增 `web_search` Agent 工具
- 集成 Tavily / SerpAPI 搜索 API
- 搜索结果摘要后注入上下文

### 4. 其他方向
- 对话导出 Markdown
- 暗色主题切换
- 语音输入/朗读（Web Speech API）
- 多用户隔离（SQLite）

## 开发命令

```bash
npm run dev          # 前后端热更新开发
npm run dev:server   # 仅后端
npm run dev:web      # 仅前端
npm run build        # 生产构建
npm run typecheck    # 类型检查
npm run start        # 启动生产后端
```

## 免责声明

本项目仅用于个人学习，不做商用。请勿将 API Key 提交到版本控制。
