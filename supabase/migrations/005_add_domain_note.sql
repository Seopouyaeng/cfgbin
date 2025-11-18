-- Add note field to domains table
ALTER TABLE domains 
  ADD COLUMN IF NOT EXISTS note TEXT;

-- Add comment to explain
COMMENT ON COLUMN domains.note IS 'Optional note/description for the domain';

