import express from "express";
import cors from "cors";
import chatRoutes from "./routes/chat.js";
import sessionRoutes from "./routes/sessions.js";
import knowledgeRoutes from "./routes/knowledge.js";
import healthRoutes from "./routes/health.js";
import { errorHandler } from "./middleware/error-handler.js";
import { config, paths } from "./config/env.js";
import { ensureDir } from "./storage/json-store.js";

/**
 * 创建 Express 应用实例
 * 注册所有路由与中间件
 */
export async function createApp(): Promise<express.Application> {
  // 确保数据目录存在
  await ensureDir(paths.sessions);
  await ensureDir(paths.knowledge);
  await ensureDir(paths.vectors);

  const app = express();

  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "1mb" }));

  // API 路由
  app.use("/api/health", healthRoutes);
  app.use("/api/sessions", sessionRoutes);
  app.use("/api/chat", chatRoutes);
  app.use("/api/knowledge", knowledgeRoutes);

  // 全局错误处理
  app.use(errorHandler);

  return app;
}

/** 启动 HTTP 服务 */
export async function startServer(): Promise<void> {
  const app = await createApp();

  app.listen(config.port, () => {
    console.log(`
╔══════════════════════════════════════════════╗
║   豆包本地版 - 后端服务已启动                  ║
║   地址: http://localhost:${config.port}              ║
║   模型: ${config.modelProvider} / ${config.modelProvider === "openai" ? config.openaiModel : config.ollamaModel}          ║
╚══════════════════════════════════════════════╝
    `);
  });
}
