CREATE TABLE `bills` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`amount` integer NOT NULL,
	`due_date` text NOT NULL,
	`paid_on` text,
	CONSTRAINT "bills_amount_check" CHECK("bills"."amount" > 0)
);
