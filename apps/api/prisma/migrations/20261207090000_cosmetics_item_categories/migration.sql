-- Item categories for a cosmetics manufacturer. Existing items keep a category: each old
-- value maps to one new value (the seed sets the real categories).
ALTER TYPE "ItemCategory" RENAME TO "ItemCategory_old";

CREATE TYPE "ItemCategory" AS ENUM (
  'RAW_MATERIALS',
  'FRAGRANCES',
  'PACKAGING',
  'LAB_SUPPLIES',
  'PRODUCTION_CONSUMABLES',
  'MARKETING_MATERIALS'
);

DROP INDEX "items_deletedAt_status_category_idx";

ALTER TABLE "items" ALTER COLUMN "category" TYPE "ItemCategory" USING (
  CASE "category"::text
    WHEN 'PANTRY' THEN 'RAW_MATERIALS'
    WHEN 'HOUSEKEEPING' THEN 'FRAGRANCES'
    WHEN 'STATIONERY' THEN 'PACKAGING'
    WHEN 'IT_HARDWARE' THEN 'LAB_SUPPLIES'
    WHEN 'ELECTRICAL' THEN 'PRODUCTION_CONSUMABLES'
    WHEN 'FURNITURE' THEN 'MARKETING_MATERIALS'
  END
)::"ItemCategory";

CREATE INDEX "items_deletedAt_status_category_idx" ON "items"("deletedAt", "status", "category");

DROP TYPE "ItemCategory_old";
