import { v4 as uuidv4 } from "uuid";
import { ChatModelFactory } from "../models/chat-model.js";
import { ConversationMemoryManager } from "../memory/conversation-memory.js";
import { SYSTEM_PROMPT } from "../config/system-prompt.js";
import { ragService } from "../rag/rag-service.js";
import { agentGraphService } from "../agent/agent-graph.js";
import { sessionService } from "./session-service.js";
import type { ChatMessage, SseEventPayload } from "../types/index.js";

/** SSE 事件推送回调 */
export type SseCallback = (event: SseEventPayload) => void;

/**
 * 聊天服务：编排记忆、RAG、Agent、流式输出
 */
export class ChatService {
  /**
   * 处理用户消息并流式返回 AI 回答
   */
  async streamChat(
    sessionId: string,
    userMessage: string,
    options: { useRag?: boolean; useAgent?: boolean },
    onEvent: SseCallback
  ): Promise<void> {
    const session = await sessionService.getSession(sessionId);
    if (!session) {
      throw new Error("会话不存在，请新建对话后重试");
    }

    const userMsg: ChatMessage = {
      id: uuidv4(),
      role: "user",
      content: userMessage,
      createdAt: new Date().toISOString(),
    };
    await sessionService.addMessage(sessionId, userMsg);

    const assistantMsgId = uuidv4();
    let fullResponse = "";

    try {
      const memory = new ConversationMemoryManager(sessionId);
      await memory.loadFromMessages(session.messages);

      // RAG 检索增强
      let ragContext = "";
      if (options.useRag) {
        const { context } = await ragService.retrieveContext(userMessage);
        ragContext = context;
      }

      if (options.useAgent) {
        // Agent 模式：LangGraph 多步工具调用
        const history = await memory.getMessages();
        const agentMessages = agentGraphService.buildAgentMessages(history, userMessage);
        fullResponse = await agentGraphService.streamAgent(agentMessages, onEvent);
      } else {
        // 普通流式对话模式
        const model = ChatModelFactory.createChatModel();
        const messages = await memory.buildMessages(SYSTEM_PROMPT, userMessage, ragContext);

        const stream = await model.stream(messages);
        for await (const chunk of stream) {
          const token = typeof chunk.content === "string"
            ? chunk.content
            : JSON.stringify(chunk.content);

          if (token) {
            fullResponse += token;
            onEvent({ type: "token", content: token, messageId: assistantMsgId });
          }
        }
      }

      // 保存助手回复
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: fullResponse,
        createdAt: new Date().toISOString(),
      };
      await sessionService.addMessage(sessionId, assistantMsg);
      await memory.saveContext(userMessage, fullResponse);

      // 首条消息时自动更新会话标题
      const updatedSession = await sessionService.getSession(sessionId);
      if (updatedSession && updatedSession.messages.length <= 2 && updatedSession.title === "新对话") {
        const newTitle = sessionService.generateTitle(userMessage);
        await sessionService.updateTitle(sessionId, newTitle);
        onEvent({ type: "session_title", title: newTitle, sessionId });
      }

      onEvent({ type: "done", messageId: assistantMsgId, content: fullResponse });
    } catch (err) {
      const errorMessage = this.formatError(err);
      onEvent({ type: "error", error: errorMessage, messageId: assistantMsgId });
      throw new Error(errorMessage);
    }
  }

  /** 统一错误信息格式化 */
  private formatError(err: unknown): string {
    if (!(err instanceof Error)) {
      return "未知错误，请稍后重试";
    }

    const msg = err.message.toLowerCase();

    if (msg.includes("timeout") || msg.includes("timed out")) {
      return "模型响应超时，请检查网络或切换本地 Ollama 模型";
    }
    if (msg.includes("api key") || msg.includes("unauthorized") || msg.includes("401")) {
      return "API 密钥无效或未配置，请检查 .env 中的 OPENAI_API_KEY";
    }
    if (msg.includes("econnrefused") || msg.includes("ollama")) {
      return "无法连接 Ollama 服务，请确认已启动：ollama serve";
    }
    if (msg.includes("lance") || msg.includes("vector")) {
      return "向量库操作失败，请尝试重新上传文档";
    }
    if (msg.includes("rate limit") || msg.includes("429")) {
      return "API 调用频率超限，请稍后重试";
    }

    return err.message;
  }
}

export const chatService = new ChatService();
