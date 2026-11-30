ALTER TABLE "Position" ADD COLUMN "claimId" text;--> statement-breakpoint
ALTER TABLE "Rewrite" ADD COLUMN "claimId" text;--> statement-breakpoint
ALTER TABLE "Rewrite" ADD COLUMN "approvedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "Rewrite" ADD COLUMN "withdrawnAt" timestamp (3);