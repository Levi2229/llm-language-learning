import type { Entry, ReviewEvent, ReviewRating } from "@phrasebook/shared";
import type { IEntryRepository } from "../repositories/IEntryRepository.js";
import type { IReviewRepository } from "../repositories/IReviewRepository.js";
import { computeNextReviewAt } from "./ReviewSchedulingService.js";
import { newId } from "../utils/ids.js";

export class ReviewService {
  constructor(
    private readonly entries: IEntryRepository,
    private readonly reviews: IReviewRepository,
  ) {}

  async recordReview(entryId: string, rating: ReviewRating): Promise<{ entry: Entry; event: ReviewEvent }> {
    const entry = await this.entries.getById(entryId);
    if (!entry) {
      throw new Error("ENTRY_NOT_FOUND");
    }
    const reviewedAt = new Date().toISOString();
    const previousNext = entry.nextReviewAt;
    const newNext = computeNextReviewAt(rating, new Date(reviewedAt));
    const event: ReviewEvent = {
      id: newId(),
      entryId,
      rating,
      reviewedAt,
      previousNextReviewAt: previousNext,
      newNextReviewAt: newNext,
    };
    await this.reviews.append(event);
    const updated: Entry = {
      ...entry,
      lastReviewedAt: reviewedAt,
      nextReviewAt: newNext,
      reviewCount: entry.reviewCount + 1,
      updatedAt: reviewedAt,
    };
    const saved = await this.entries.update(updated);
    return { entry: saved, event };
  }
}
