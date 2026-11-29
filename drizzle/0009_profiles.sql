CREATE TABLE "ProfileLink" (
	"id" text PRIMARY KEY NOT NULL,
	"qid" text NOT NULL,
	"relation" text NOT NULL,
	"reportId" text NOT NULL,
	"rewriteId" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Profile" (
	"qid" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"record" jsonb,
	"works" jsonb,
	"fetchedAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ProfileLink" ADD CONSTRAINT "ProfileLink_qid_fkey" FOREIGN KEY ("qid") REFERENCES "public"."Profile"("qid") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProfileLink" ADD CONSTRAINT "ProfileLink_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "public"."SavedReport"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProfileLink" ADD CONSTRAINT "ProfileLink_rewriteId_fkey" FOREIGN KEY ("rewriteId") REFERENCES "public"."Rewrite"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "ProfileLink_qid_relation_idx" ON "ProfileLink" USING btree ("qid","relation","createdAt");--> statement-breakpoint
CREATE INDEX "Profile_kind_label_idx" ON "Profile" USING btree ("kind","label");