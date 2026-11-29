ALTER TABLE "Rewrite" ADD COLUMN "authorId" text;--> statement-breakpoint
CREATE INDEX "Rewrite_authorId_idx" ON "Rewrite" USING btree ("authorId");