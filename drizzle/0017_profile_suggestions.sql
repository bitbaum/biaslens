CREATE TABLE "ProfileSuggestion" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"name" text NOT NULL,
	"about" text NOT NULL,
	"sources" jsonb NOT NULL,
	"state" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ProfileSuggestion_accountId_createdAt_idx" ON "ProfileSuggestion" USING btree ("accountId","createdAt");--> statement-breakpoint
CREATE INDEX "ProfileSuggestion_state_createdAt_idx" ON "ProfileSuggestion" USING btree ("state","createdAt");