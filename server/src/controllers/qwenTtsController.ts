import type { Request, Response } from "express";
import { synthesizeQwenTts } from "../services/qwenTtsService.js";

export function createQwenTtsController() {
  return async (req: Request, res: Response) => {
    const body = req.body as {
      text?: string;
      lang_disp?: string;
      spk_disp?: string;
      instruct?: string;
    };
    if (!body.text || typeof body.text !== "string" || !body.text.trim()) {
      res.status(400).json({ error: "text is required" });
      return;
    }
    try {
      const { buffer, contentType } = await synthesizeQwenTts({
        text: body.text,
        lang_disp: typeof body.lang_disp === "string" ? body.lang_disp : undefined,
        spk_disp: typeof body.spk_disp === "string" ? body.spk_disp : undefined,
        instruct: typeof body.instruct === "string" ? body.instruct : undefined,
      });
      res.setHeader("Content-Type", contentType);
      res.send(buffer);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (
        msg.startsWith("QWEN_TTS_FETCH_") ||
        msg === "QWEN_TTS_NO_AUDIO" ||
        msg === "QWEN_TTS_BAD_RESPONSE" ||
        msg === "QWEN_TTS_UNRECOGNIZED_AUDIO" ||
        msg === "QWEN_TTS_EMPTY_TEXT"
      ) {
        res.status(502).json({ error: "QWEN_TTS_FAILED", detail: msg });
        return;
      }
      res.status(502).json({ error: "QWEN_TTS_FAILED", detail: msg });
    }
  };
}
