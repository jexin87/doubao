import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type { AppConfig, ModelProvider } from "../types/index.js";

// 加载根目录 .env 文件
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../../../..");
dotenv.config({ path: path.join(rootDir, ".env") });

/** 解析模型提供商，非法值回退到 ollama */
function parseProvider(value: string | undefined): ModelProvider {
  if (value === "openai" || value === "ollama") {
    return value;
  }
  return "ollama";
}

/** 解析正整数环境变量 */
function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * 应用配置单例
 * 从环境变量读取所有运行参数，供各层模块注入使用
 */
export const config: AppConfig = {
  port: parsePositiveInt(process.env.PORT, 3001),
  nodeEnv: process.env.NODE_ENV ?? "development",
  dataDir: process.env.DATA_DIR
    ? path.resolve(rootDir, process.env.DATA_DIR)
    : path.join(rootDir, "data"),
  modelProvider: parseProvider(process.env.MODEL_PROVIDER),
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiBaseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
  openaiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "llama3.2",
  embeddingProvider: parseProvider(process.env.EMBEDDING_PROVIDER),
  embeddingModel: process.env.EMBEDDING_MODEL ?? "nomic-embed-text",
  ragTopK: parsePositiveInt(process.env.RAG_TOP_K, 4),
  chunkSize: parsePositiveInt(process.env.CHUNK_SIZE, 800),
  chunkOverlap: parsePositiveInt(process.env.CHUNK_OVERLAP, 150),
  agentMaxIterations: parsePositiveInt(process.env.AGENT_MAX_ITERATIONS, 6),
  modelTimeoutMs: parsePositiveInt(process.env.MODEL_TIMEOUT_MS, 120_000),
};

/** 获取各类数据存储路径 */
export const paths = {
  root: rootDir,
  sessions: path.join(config.dataDir, "sessions"),
  knowledge: path.join(config.dataDir, "knowledge"),
  vectors: path.join(config.dataDir, "vectors"),
  knowledgeMeta: path.join(config.dataDir, "knowledge", "metadata.json"),
};
