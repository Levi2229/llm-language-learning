import type { TranslateRequest, TranslateResult } from "@phrasebook/shared";

export interface ITranslationProvider {
  translateAndAnalyze(req: TranslateRequest): Promise<TranslateResult>;
}
