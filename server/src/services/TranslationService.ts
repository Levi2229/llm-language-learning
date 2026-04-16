import type { TranslateRequest, TranslateResult } from "@phrasebook/shared";
import type { ITranslationProvider } from "./translation/ITranslationProvider.js";

export class TranslationService {
  constructor(private readonly provider: ITranslationProvider) {}

  translateAndAnalyze(req: TranslateRequest): Promise<TranslateResult> {
    return this.provider.translateAndAnalyze(req);
  }
}
