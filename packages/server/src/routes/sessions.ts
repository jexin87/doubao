import { Router } from "express";
import { sessionService } from "../services/session-service.js";
import { asyncHandler, AppError } from "../middleware/error-handler.js";

const router = Router();

/** 获取所有会话 */
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const sessions = await sessionService.listSessions();
    res.json({ success: true, data: sessions });
  })
);

/** 创建新会话 */
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const title = typeof req.body.title === "string" ? req.body.title : undefined;
    const session = await sessionService.createSession(title);
    res.status(201).json({ success: true, data: session });
  })
);

/** 获取单个会话详情 */
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const session = await sessionService.getSession(req.params.id);
    if (!session) {
      throw new AppError("会话不存在", 404);
    }
    res.json({ success: true, data: session });
  })
);

/** 更新会话标题 */
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { title } = req.body as { title?: string };
    if (!title?.trim()) {
      throw new AppError("标题不能为空", 400);
    }
    const session = await sessionService.updateTitle(req.params.id, title.trim());
    res.json({ success: true, data: session });
  })
);

/** 删除会话 */
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await sessionService.deleteSession(req.params.id);
    res.json({ success: true });
  })
);

export default router;
