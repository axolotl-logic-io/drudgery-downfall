-- The roster changed: each stored fight moves to the new monster that took
-- its old monster's place, with the same circle, attack and hit points.
UPDATE "fights" SET "monster" = CASE "monster"
  WHEN 'skeleton' THEN 'gnome'
  WHEN 'ghoul' THEN 'glutton'
  WHEN 'draugr' THEN 'troglodyte'
  WHEN 'revenant' THEN 'parasite'
  WHEN 'wraith' THEN 'ifrit'
  WHEN 'lich' THEN 'daemon'
  ELSE "monster"
END;
