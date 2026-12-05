-- Sort vendor names alphabetically regardless of case ("alpha" before "Bravo").
-- und-x-icu is the ICU root collation, available in every Postgres build with ICU (including Neon).
ALTER TABLE "vendors" ALTER COLUMN "name" TYPE TEXT COLLATE "und-x-icu";
