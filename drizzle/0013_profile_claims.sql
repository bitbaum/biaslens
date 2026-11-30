CREATE TABLE "Position" (
	"id" text PRIMARY KEY NOT NULL,
	"qid" text NOT NULL,
	"origin" text NOT NULL,
	"text" text NOT NULL,
	"sourceUrl" text,
	"sourceTitle" text,
	"authorId" text,
	"rewriteId" text,
	"passage" text,
	"withdrawnAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ProfileClaim" (
	"id" text PRIMARY KEY NOT NULL,
	"qid" text NOT NULL,
	"accountId" text NOT NULL,
	"state" text NOT NULL,
	"method" text NOT NULL,
	"address" text,
	"addressSource" text,
	"code" text NOT NULL,
	"proofUrl" text,
	"checkNote" text,
	"checkedAt" timestamp (3),
	"verifiedAt" timestamp (3),
	"revokedAt" timestamp (3),
	"revokedReason" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Position" ADD CONSTRAINT "Position_qid_fkey" FOREIGN KEY ("qid") REFERENCES "public"."Profile"("qid") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Position" ADD CONSTRAINT "Position_rewriteId_fkey" FOREIGN KEY ("rewriteId") REFERENCES "public"."Rewrite"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProfileClaim" ADD CONSTRAINT "ProfileClaim_qid_fkey" FOREIGN KEY ("qid") REFERENCES "public"."Profile"("qid") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Position_qid_origin_idx" ON "Position" USING btree ("qid","origin","createdAt");--> statement-breakpoint
CREATE INDEX "ProfileClaim_accountId_idx" ON "ProfileClaim" USING btree ("accountId","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "ProfileClaim_one_verified_key" ON "ProfileClaim" USING btree ("qid") WHERE "ProfileClaim"."state" = 'verified';--> statement-breakpoint
CREATE UNIQUE INDEX "ProfileClaim_one_open_key" ON "ProfileClaim" USING btree ("qid","accountId") WHERE "ProfileClaim"."state" = 'pending';