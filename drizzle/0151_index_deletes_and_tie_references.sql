-- A reference is open to the people of its own grimoire, so the database now
-- checks that this is its passage's grimoire. The code has always copied it from
-- the passage.
ALTER TABLE "zotero_references" ADD CONSTRAINT "zotero_references_passage_fk" FOREIGN KEY ("grimoire_id","passage_id") REFERENCES "public"."passages"("grimoire_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Deleting a reference or an outline node looks for the rows that name it.
CREATE INDEX "essay_citations_reference_id_idx" ON "essay_citations" USING btree ("reference_id") WHERE "essay_citations"."reference_id" is not null;--> statement-breakpoint
CREATE INDEX "essay_word_changes_node_id_idx" ON "essay_word_changes" USING btree ("node_id") WHERE "essay_word_changes"."node_id" is not null;