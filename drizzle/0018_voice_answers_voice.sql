ALTER TABLE "Rewrite" ADD COLUMN "inReplyToId" text;--> statement-breakpoint
ALTER TABLE "Rewrite" ADD CONSTRAINT "Rewrite_inReplyToId_fkey" FOREIGN KEY ("inReplyToId") REFERENCES "public"."Rewrite"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Rewrite_inReplyToId_idx" ON "Rewrite" USING btree ("inReplyToId");