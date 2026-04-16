import type { TranslateRequest, TranslateResult } from "@phrasebook/shared";
import { apiJson } from "./useApi";

export async function translatePhrase(req: TranslateRequest): Promise<TranslateResult> {
  return apiJson<TranslateResult>("/api/translate", {
    method: "POST",
    body: JSON.stringify(req),
  });
}
