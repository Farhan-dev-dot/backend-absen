CREATE TABLE "attendance_summaries" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"period" varchar(7) NOT NULL,
	"hari_kerja" integer NOT NULL,
	"hadir" integer NOT NULL,
	"sakit" integer NOT NULL,
	"cuti" integer NOT NULL,
	"alpha" integer NOT NULL,
	CONSTRAINT "attendance_summaries_employee_id_period_unique" UNIQUE("employee_id","period")
);
--> statement-breakpoint
CREATE TABLE "bank_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"bank" varchar(50) NOT NULL,
	"account_no" varchar(30) NOT NULL,
	CONSTRAINT "bank_accounts_employee_id_unique" UNIQUE("employee_id")
);
--> statement-breakpoint
CREATE TABLE "business_trips" (
	"trip_id" varchar(20) PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"destination" varchar(100) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"daily_allowance" integer NOT NULL,
	"transport_cost" integer NOT NULL,
	"accommodation_cost" integer NOT NULL,
	"status" varchar(20) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	CONSTRAINT "departments_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "medical_claims" (
	"claim_id" varchar(20) PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"claim_date" date NOT NULL,
	"type" varchar(30) NOT NULL,
	"amount" integer NOT NULL,
	"status" varchar(20) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payrolls" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"period" varchar(7) NOT NULL,
	"basic_salary" integer NOT NULL,
	"absent_days" integer NOT NULL,
	"absent_deduction" integer NOT NULL,
	"trip_allowance" integer NOT NULL,
	"medical_reimburse" integer NOT NULL,
	"bpjs_kesehatan" integer NOT NULL,
	"pph21" integer NOT NULL,
	"net_salary" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payrolls_employee_id_period_unique" UNIQUE("employee_id","period")
);
--> statement-breakpoint
CREATE TABLE "tax_profiles" (
	"employee_id" integer PRIMARY KEY NOT NULL,
	"ptkp_status" varchar(10) NOT NULL,
	"has_npwp" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendances" ADD COLUMN "status" varchar(20) DEFAULT 'hadir' NOT NULL;--> statement-breakpoint
ALTER TABLE "attendances" ADD COLUMN "late_minutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "department_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "manager_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "salary" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_summaries" ADD CONSTRAINT "attendance_summaries_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_trips" ADD CONSTRAINT "business_trips_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_claims" ADD CONSTRAINT "medical_claims_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payrolls" ADD CONSTRAINT "payrolls_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_profiles" ADD CONSTRAINT "tax_profiles_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_manager_id_users_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;