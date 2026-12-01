CREATE TABLE "Follow" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"kind" text NOT NULL,
	"target" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "Follow_account_kind_target_key" ON "Follow" USING btree ("accountId","kind","target");--> statement-breakpoint
CREATE INDEX "Follow_kind_target_idx" ON "Follow" USING btree ("kind","target");