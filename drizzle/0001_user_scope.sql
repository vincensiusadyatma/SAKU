ALTER TABLE "categories" DROP CONSTRAINT "categories_name_type_unique";--> statement-breakpoint
ALTER TABLE "tags" DROP CONSTRAINT "tags_name_unique";--> statement-breakpoint
-- Existing rows belong to the first superadmin. Add the column nullable, fill it, then make it NOT NULL.
ALTER TABLE "accounts" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "bills" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "budgets" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "recurring" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "tags" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "user_id" integer;--> statement-breakpoint
UPDATE "accounts" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "bills" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "budgets" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "categories" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "recurring" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "tags" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
UPDATE "transactions" SET "user_id" = (SELECT "id" FROM "users" WHERE "role" = 'superadmin' ORDER BY "id" LIMIT 1);--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bills" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "budgets" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "recurring" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "tags" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring" ADD CONSTRAINT "recurring_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_name_type_unique" UNIQUE("user_id","name","type");--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_name_unique" UNIQUE("user_id","name");
