ALTER TABLE "Profile" ADD COLUMN "autoPublish" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "Rewrite" ADD COLUMN "held" boolean DEFAULT false NOT NULL;