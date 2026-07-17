/** 消息角色 */
export type MessageRole = "user" | "assistant" | "system" | "tool";

/** 聊天消息 */
export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  streaming?: boolean;
}

/** 会话 */
export interface Session {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

/** 知识库文档 */
export interface KnowledgeDocument {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  chunkCount: number;
  createdAt: string;
}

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

/** API 响应 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 运行时信息 */
export interface RuntimeInfo {
  status: string;
  model: string;
  provider: string;
  embeddingModel: string;
  embeddingProvider: string;
}
