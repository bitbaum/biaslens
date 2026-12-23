ALTER TABLE "WrittenArticle" ADD COLUMN "seriesSlug" text;--> statement-breakpoint
ALTER TABLE "WrittenArticle" ADD COLUMN "seriesTitle" text;--> statement-breakpoint
ALTER TABLE "WrittenArticle" ADD COLUMN "seriesOrder" integer;--> statement-breakpoint
ALTER TABLE "WrittenArticle" ADD COLUMN "canonicalUrl" text;--> statement-breakpoint
ALTER TABLE "WrittenArticle" ADD COLUMN "crosspost" jsonb;--> statement-breakpoint
CREATE INDEX "WrittenArticle_seriesSlug_idx" ON "WrittenArticle" USING btree ("seriesSlug");
