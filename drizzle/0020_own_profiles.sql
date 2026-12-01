CREATE TABLE "ProfileAlias" (
	"fromId" text PRIMARY KEY NOT NULL,
	"toId" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Profile" ADD COLUMN "origin" text DEFAULT 'wikidata' NOT NULL;--> statement-breakpoint
ALTER TABLE "Profile" ADD COLUMN "createdBy" text;--> statement-breakpoint
ALTER TABLE "Profile" ADD COLUMN "sources" jsonb;--> statement-breakpoint
CREATE INDEX "Profile_createdBy_idx" ON "Profile" USING btree ("createdBy");