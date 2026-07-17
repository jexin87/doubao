/** 消息角色类型 */
export type MessageRole = "user" | "assistant" | "system" | "tool";

/** 单条聊天消息 */
export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  /** 是否为流式生成中的消息 */
  streaming?: boolean;
}

/** 会话实体 */
export interface Session {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

/** 知识库文档元数据 */
export interface KnowledgeDocument {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  chunkCount: number;
  createdAt: string;
}

/** 模型提供商枚举 */
export type ModelProvider = "openai" | "ollama";

/** SSE 事件类型 */
export type SseEventType =
  | "token"
  | "tool_start"
  | "tool_end"
  | "done"
  | "error"
  | "session_title";

/** SSE 事件载荷 */
export interface SseEventPayload {
  type: SseEventType;
  content?: string;
  toolName?: string;
  toolResult?: string;
  messageId?: string;
  sessionId?: string;
  title?: string;
  error?: string;
}

/** API 统一响应结构 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 聊天请求体 */
export interface ChatRequestBody {
  sessionId: string;
  message: string;
  useRag?: boolean;
  useAgent?: boolean;
}

/** 向量检索结果 */
export interface RetrievalResult {
  content: string;
  score: number;
  source: string;
  documentId: string;
}

/** 应用配置（从环境变量解析） */
export interface AppConfig {
  port: number;
  nodeEnv: string;
  dataDir: string;
  modelProvider: ModelProvider;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
  embeddingProvider: ModelProvider;
  embeddingModel: string;
  ragTopK: number;
  chunkSize: number;
  chunkOverlap: number;
  agentMaxIterations: number;
  modelTimeoutMs: number;
}
