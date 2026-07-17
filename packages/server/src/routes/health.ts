import { Router } from "express";
import { getRuntimeInfo } from "../services/session-service.js";

const router = Router();

/** 健康检查与运行时信息 */
router.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      timestamp: new Date().toISOString(),
      ...getRuntimeInfo(),
    },
  });
});

export default router;
