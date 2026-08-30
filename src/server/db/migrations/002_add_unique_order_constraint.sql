-- Migration: Add UNIQUE constraint to prevent duplicate Order ID per user
-- Business Rule: One user cannot submit multiple receipts with the same Order ID
-- This prevents users from gaming the system by re-uploading receipts with duplicate order IDs

-- Create a unique index on (user_id, order_id) combination
-- This ensures that each user can only submit ONE receipt per Order ID
CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_user_order_unique 
ON receipts(user_id, order_id);

-- Add comment explaining the business rule
COMMENT ON INDEX idx_receipts_user_order_unique IS 
'Prevents duplicate receipt submissions: one user cannot submit multiple receipts with the same Order ID';
