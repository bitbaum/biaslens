CREATE TABLE "Job" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"state" text NOT NULL,
	"requester" text NOT NULL,
	"input" jsonb NOT NULL,
	"result" jsonb,
	"error" jsonb,
	"attempts" integer DEFAULT 0 NOT NULL,
	"lockedUntil" timestamp (3),
	"startedAt" timestamp (3),
	"finishedAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "Job_state_createdAt_idx" ON "Job" USING btree ("state","createdAt");--> statement-breakpoint
CREATE INDEX "Job_requester_createdAt_idx" ON "Job" USING btree ("requester","createdAt");