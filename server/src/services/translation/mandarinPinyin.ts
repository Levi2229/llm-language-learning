import { pinyin } from "pinyin-pro";

export function pinyinFromHanzi(hanzi: string): string {
  const t = hanzi.trim();
  if (!t) return "";
  return pinyin(t, { toneType: "symbol" }).trim();
}
