CREATE TABLE "AuthorProfile" (
	"accountId" text PRIMARY KEY NOT NULL,
	"handle" text NOT NULL,
	"displayName" text NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"portrait" text,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "AuthorProfile_handle_key" ON "AuthorProfile" USING btree ("handle");