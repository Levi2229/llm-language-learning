import type { ReviewEvent } from "@phrasebook/shared";

export interface IReviewRepository {
  list(): Promise<ReviewEvent[]>;
  append(event: ReviewEvent): Promise<ReviewEvent>;
  replaceAll(events: ReviewEvent[]): Promise<void>;
}
