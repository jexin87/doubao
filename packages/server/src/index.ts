import { startServer } from "./app.js";

/** 应用入口 */
startServer().catch((err: unknown) => {
  console.error("服务启动失败:", err);
  process.exit(1);
});
