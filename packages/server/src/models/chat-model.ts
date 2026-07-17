import { ChatOpenAI } from "@langchain/openai";
import { ChatOllama } from "@langchain/ollama";
import { OllamaEmbeddings } from "@langchain/ollama";
import { OpenAIEmbeddings } from "@langchain/openai";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { Embeddings } from "@langchain/core/embeddings";
import { config } from "../config/env.js";
import type { ModelProvider } from "../types/index.js";

/**
 * 模型层：统一封装 OpenAI / Ollama 双模型
 * 通过环境变量 MODEL_PROVIDER 一键切换
 */
export class ChatModelFactory {
  /** 创建聊天模型实例 */
  static createChatModel(provider?: ModelProvider): BaseChatModel {
    const selected = provider ?? config.modelProvider;

    if (selected === "openai") {
      if (!config.openaiApiKey) {
        throw new Error("未配置 OPENAI_API_KEY，请在 .env 中设置或切换为 Ollama 模式");
      }
      return new ChatOpenAI({
        apiKey: config.openaiApiKey,
        model: config.openaiModel,
        configuration: { baseURL: config.openaiBaseUrl },
        temperature: 0.7,
        timeout: config.modelTimeoutMs,
        streaming: true,
      });
    }

    return new ChatOllama({
      baseUrl: config.ollamaBaseUrl,
      model: config.ollamaModel,
      temperature: 0.7,
    });
  }

  /** 创建 Embedding 模型实例（用于 RAG 向量化） */
  static createEmbeddingModel(provider?: ModelProvider): Embeddings {
    const selected = provider ?? config.embeddingProvider;

    if (selected === "openai") {
      if (!config.openaiApiKey) {
        throw new Error("未配置 OPENAI_API_KEY，Embedding 无法使用 OpenAI 模式");
      }
      return new OpenAIEmbeddings({
        apiKey: config.openaiApiKey,
        model: config.embeddingModel,
        configuration: { baseURL: config.openaiBaseUrl },
      });
    }

    return new OllamaEmbeddings({
      baseUrl: config.ollamaBaseUrl,
      model: config.embeddingModel,
    });
  }

  /** 获取当前模型配置信息（供前端展示） */
  static getModelInfo(): {
    chatProvider: ModelProvider;
    chatModel: string;
    embeddingProvider: ModelProvider;
    embeddingModel: string;
  } {
    return {
      chatProvider: config.modelProvider,
      chatModel:
        config.modelProvider === "openai" ? config.openaiModel : config.ollamaModel,
      embeddingProvider: config.embeddingProvider,
      embeddingModel: config.embeddingModel,
    };
  }
}
