import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from "@langchain/core/messages";
import { BufferMemory } from "langchain/memory";
import { ChatMessageHistory } from "langchain/stores/message/in_memory";
import type { ChatMessage } from "../types/index.js";

/**
 * 记忆层：基于 LangChain ConversationBufferMemory
 * 将 JSON 持久化的历史消息同步到 BufferMemory，供链式调用使用
 */
export class ConversationMemoryManager {
  private readonly memory: BufferMemory;
  private readonly history: ChatMessageHistory;

  constructor(sessionId: string) {
    this.history = new ChatMessageHistory();
    this.memory = new BufferMemory({
      chatHistory: this.history,
      returnMessages: true,
      memoryKey: "history",
      inputKey: "input",
      outputKey: "output",
    });
    // sessionId 预留用于后续扩展按会话隔离的持久化记忆
    void sessionId;
  }

  /** 从持久化消息列表加载到 BufferMemory */
  async loadFromMessages(messages: ChatMessage[]): Promise<void> {
    await this.history.clear();
    for (const msg of messages) {
      if (msg.role === "user") {
        await this.history.addMessage(new HumanMessage(msg.content));
      } else if (msg.role === "assistant") {
        await this.history.addMessage(new AIMessage(msg.content));
      }
    }
  }

  /** 追加一轮对话到记忆 */
  async saveContext(input: string, output: string): Promise<void> {
    await this.memory.saveContext({ input }, { output });
  }

  /** 获取 LangChain 格式的历史消息列表 */
  async getMessages(): Promise<BaseMessage[]> {
    const variables = await this.memory.loadMemoryVariables({});
    const history = variables.history;
    if (Array.isArray(history)) {
      return history as BaseMessage[];
    }
    return [];
  }

  /** 构建带系统提示词的完整消息数组 */
  async buildMessages(
    systemPrompt: string,
    userInput: string,
    ragContext?: string
  ): Promise<BaseMessage[]> {
    const history = await this.getMessages();
    const messages: BaseMessage[] = [new SystemMessage(systemPrompt)];

    // 若有 RAG 检索结果，注入为系统补充上下文
    if (ragContext) {
      messages.push(
        new SystemMessage(`以下是从知识库检索到的相关片段，请优先参考：\n\n${ragContext}`)
      );
    }

    messages.push(...history);
    messages.push(new HumanMessage(userInput));
    return messages;
  }

  /** 清空当前会话记忆 */
  async clear(): Promise<void> {
    await this.history.clear();
  }
}
