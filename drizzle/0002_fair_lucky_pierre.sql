PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`amount` integer NOT NULL,
	`account_id` integer NOT NULL,
	`category_id` integer,
	`to_account_id` integer,
	`note` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_amount_check" CHECK("__new_transactions"."amount" > 0),
	CONSTRAINT "transactions_kind_check" CHECK(("__new_transactions"."to_account_id" is null and "__new_transactions"."category_id" is not null)
        or ("__new_transactions"."to_account_id" is not null and "__new_transactions"."category_id" is null and "__new_transactions"."to_account_id" <> "__new_transactions"."account_id"))
);
--> statement-breakpoint
INSERT INTO `__new_transactions`("id", "date", "amount", "account_id", "category_id", "to_account_id", "note", "created_at") SELECT "id", "date", "amount", "account_id", "category_id", NULL, "note", "created_at" FROM `transactions`;--> statement-breakpoint
DROP TABLE `transactions`;--> statement-breakpoint
ALTER TABLE `__new_transactions` RENAME TO `transactions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;