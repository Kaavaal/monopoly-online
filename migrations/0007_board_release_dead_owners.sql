-- properties.owner_id has no foreign key to players (cross-context), so deleting a player left the deed pointing
-- at a missing id. Release those deeds to the bank; deeds with a living owner and unowned deeds stay as they are.
UPDATE properties
SET owner_id = NULL
WHERE owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM players p WHERE p.id = properties.owner_id);
