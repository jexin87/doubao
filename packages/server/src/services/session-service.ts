import { v4 as uuidv4 } from "uuid";
import path from "node:path";
import fs from "node:fs/promises";
import type { Session, ChatMessage, KnowledgeDocument } from "../types/index.js";
import { paths, config } from "../config/env.js";
import { ensureDir, readJsonFile, writeJsonFile, removeFile } from "../storage/json-store.js";

/**
 * 会话服务：多会话 CRUD + JSON 文件持久化
 */
export class SessionService {
  /** 获取所有会话列表（按更新时间倒序） */
  async listSessions(): Promise<Session[]> {
    await ensureDir(paths.sessions);
    const files = await fs.readdir(paths.sessions);
    const sessions: Session[] = [];

    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const session = await readJsonFile<Session>(
        path.join(paths.sessions, file),
        null as unknown as Session
      );
      if (session?.id) {
        sessions.push(session);
      }
    }

    return sessions.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  /** 获取单个会话 */
  async getSession(sessionId: string): Promise<Session | null> {
    const filePath = path.join(paths.sessions, `${sessionId}.json`);
    return readJsonFile<Session | null>(filePath, null);
  }

  /** 创建新会话 */
  async createSession(title?: string): Promise<Session> {
    const now = new Date().toISOString();
    const session: Session = {
      id: uuidv4(),
      title: title ?? "新对话",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    await this.saveSession(session);
    return session;
  }

  /** 保存会话到 JSON 文件 */
  async saveSession(session: Session): Promise<void> {
    await ensureDir(paths.sessions);
    const filePath = path.join(paths.sessions, `${session.id}.json`);
    await writeJsonFile(filePath, session);
  }

  /** 追加消息到会话 */
  async addMessage(sessionId: string, message: ChatMessage): Promise<Session> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error("会话不存在");
    }
    session.messages.push(message);
    session.updatedAt = new Date().toISOString();
    await this.saveSession(session);
    return session;
  }

  /** 更新会话标题 */
  async updateTitle(sessionId: string, title: string): Promise<Session> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error("会话不存在");
    }
    session.title = title;
    session.updatedAt = new Date().toISOString();
    await this.saveSession(session);
    return session;
  }

  /** 删除会话 */
  async deleteSession(sessionId: string): Promise<void> {
    const filePath = path.join(paths.sessions, `${sessionId}.json`);
    await removeFile(filePath);
  }

  /** 根据首条用户消息自动生成标题 */
  generateTitle(firstMessage: string): string {
    const trimmed = firstMessage.trim();
    return trimmed.length > 20 ? `${trimmed.slice(0, 20)}...` : trimmed || "新对话";
  }
}

export const sessionService = new SessionService();

/**
 * 知识库服务：文档上传、元数据管理、向量化调度
 */
export class KnowledgeService {
  /** 读取知识库元数据列表 */
  async listDocuments(): Promise<KnowledgeDocument[]> {
    return readJsonFile<KnowledgeDocument[]>(paths.knowledgeMeta, []);
  }

  /** 保存元数据列表 */
  private async saveMetadata(docs: KnowledgeDocument[]): Promise<void> {
    await writeJsonFile(paths.knowledgeMeta, docs);
  }

  /** 上传并处理文档 */
  async uploadDocument(
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
    onChunksAdded: (count: number) => Promise<void>
  ): Promise<KnowledgeDocument> {
    const ext = path.extname(file.originalname).toLowerCase();
    if (![".txt", ".md"].includes(ext)) {
      throw new Error("仅支持 .txt 和 .md 格式文件");
    }

    const content = file.buffer.toString("utf-8");
    if (!content.trim()) {
      throw new Error("文件内容为空");
    }

    const docId = uuidv4();
    const { splitText } = await import("../rag/text-splitter.js");
    const { vectorStore } = await import("../rag/vector-store.js");

    const chunks = await splitText(content, {
      documentId: docId,
      source: file.originalname,
    });

    const chunkCount = await vectorStore.addDocuments(chunks);
    await onChunksAdded(chunkCount);

    const doc: KnowledgeDocument = {
      id: docId,
      filename: file.originalname,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      chunkCount,
      createdAt: new Date().toISOString(),
    };

    const docs = await this.listDocuments();
    docs.push(doc);
    await this.saveMetadata(docs);
    return doc;
  }

  /** 删除文档及其向量 */
  async deleteDocument(documentId: string): Promise<void> {
    const { vectorStore } = await import("../rag/vector-store.js");
    await vectorStore.deleteByDocumentId(documentId);

    const docs = await this.listDocuments();
    const filtered = docs.filter((d) => d.id !== documentId);
    await this.saveMetadata(filtered);
  }
}

export const knowledgeService = new KnowledgeService();

/** 获取当前模型配置（供 API 暴露） */
export function getRuntimeInfo() {
  return {
    model: config.modelProvider === "openai" ? config.openaiModel : config.ollamaModel,
    provider: config.modelProvider,
    embeddingModel: config.embeddingModel,
    embeddingProvider: config.embeddingProvider,
  };
}
