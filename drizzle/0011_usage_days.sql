CREATE TABLE "UsageDay" (
	"day" text NOT NULL,
	"event" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "UsageDay_day_event_key" ON "UsageDay" USING btree ("day","event");