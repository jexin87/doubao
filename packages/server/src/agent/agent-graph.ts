import { createReactAgent } from "@langchain/langgraph/prebuilt";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { BaseMessage } from "@langchain/core/messages";
import { HumanMessage } from "@langchain/core/messages";
import { ChatModelFactory } from "../models/chat-model.js";
import { AGENT_SYSTEM_PROMPT } from "../config/system-prompt.js";
import { config } from "../config/env.js";
import { calculatorTool } from "./tools/calculator.js";
import { codeInterpreterTool } from "./tools/code-interpreter.js";
import { createDocumentRetrievalTool } from "./tools/document-retrieval.js";
import type { SseEventPayload } from "../types/index.js";

/** Agent 流式回调类型 */
export type AgentStreamCallback = (event: SseEventPayload) => void;

/**
 * Agent 层：基于 LangGraph 的多步骤智能代理
 * 集成计算器、代码解释器、文档检索三大工具
 */
export class AgentGraphService {
  private readonly model: BaseChatModel;

  constructor() {
    this.model = ChatModelFactory.createChatModel();
  }

  /** 创建 ReAct Agent 图 */
  private createAgent() {
    const tools = [
      calculatorTool,
      codeInterpreterTool,
      createDocumentRetrievalTool(),
    ];

    return createReactAgent({
      llm: this.model,
      tools,
      messageModifier: AGENT_SYSTEM_PROMPT,
    });
  }

  /**
   * 流式执行 Agent，通过回调推送 SSE 事件
   */
  async streamAgent(
    messages: BaseMessage[],
    onEvent: AgentStreamCallback
  ): Promise<string> {
    const agent = this.createAgent();
    let fullContent = "";

    try {
      const stream = await agent.stream(
        { messages },
        { recursionLimit: config.agentMaxIterations }
      );

      for await (const chunk of stream) {
        // LangGraph 流式输出按节点分块
        const agentChunk = chunk as Record<string, { messages?: BaseMessage[] }>;

        for (const nodeOutput of Object.values(agentChunk)) {
          if (!nodeOutput?.messages) continue;

          for (const msg of nodeOutput.messages) {
            const msgType = msg._getType();

            // 工具调用开始
            if ("tool_calls" in msg && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
              for (const toolCall of msg.tool_calls) {
                onEvent({
                  type: "tool_start",
                  toolName: toolCall.name,
                  content: JSON.stringify(toolCall.args),
                });
              }
            }

            // 工具返回结果
            if (msgType === "tool") {
              const toolMsg = msg as { name?: string; content: string };
              onEvent({
                type: "tool_end",
                toolName: toolMsg.name ?? "unknown",
                toolResult: String(toolMsg.content),
              });
            }

            // AI 回复 token
            if (msgType === "ai" && msg.content) {
              const text = typeof msg.content === "string"
                ? msg.content
                : JSON.stringify(msg.content);

              const hasToolCalls =
                "tool_calls" in msg &&
                Array.isArray(msg.tool_calls) &&
                msg.tool_calls.length > 0;

              if (text && !hasToolCalls) {
                fullContent = text;
                onEvent({ type: "token", content: text });
              }
            }
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Agent 执行失败";
      throw new Error(`Agent 错误：${message}`);
    }

    return fullContent;
  }

  /** 构建 Agent 输入消息（历史 + 当前用户输入） */
  buildAgentMessages(history: BaseMessage[], userInput: string): BaseMessage[] {
    return [...history, new HumanMessage(userInput)];
  }
}

export const agentGraphService = new AgentGraphService();
