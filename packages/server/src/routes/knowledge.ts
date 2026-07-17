import { Router } from "express";
import multer from "multer";
import { knowledgeService } from "../services/session-service.js";
import { asyncHandler, AppError } from "../middleware/error-handler.js";

const router = Router();

/** 内存存储上传文件（学习项目无需落盘原文件） */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const allowed = [".txt", ".md"];
    const ext = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf("."));
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("仅支持 .txt 和 .md 文件"));
    }
  },
});

/** 获取知识库文档列表 */
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const docs = await knowledgeService.listDocuments();
    res.json({ success: true, data: docs });
  })
);

/** 上传文档并向量化 */
router.post(
  "/upload",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError("请选择要上传的文件", 400);
    }

    const doc = await knowledgeService.uploadDocument(req.file, async () => {
      // 切片回调预留扩展点
    });

    res.status(201).json({ success: true, data: doc });
  })
);

/** 删除知识库文档 */
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await knowledgeService.deleteDocument(req.params.id);
    res.json({ success: true });
  })
);

export default router;
