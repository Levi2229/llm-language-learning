import type { ReviewRating } from "@phrasebook/shared";

const DAY_MS = 24 * 60 * 60 * 1000;

const OFFSETS: Record<ReviewRating, number> = {
  again: 1 * DAY_MS,
  hard: 3 * DAY_MS,
  good: 7 * DAY_MS,
  easy: 14 * DAY_MS,
};

export function computeNextReviewAt(rating: ReviewRating, from: Date = new Date()): string {
  const ms = OFFSETS[rating];
  return new Date(from.getTime() + ms).toISOString();
}
