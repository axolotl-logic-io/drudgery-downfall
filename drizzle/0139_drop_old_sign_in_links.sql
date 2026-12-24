-- Better Auth keeps sign-in links in its own table (0134_better_auth). The
-- live build no longer reads or writes the old sign-up and sign-in links, so
-- both tables go with any links left in them.
DROP TABLE "signup_links" CASCADE;--> statement-breakpoint
DROP TABLE "login_links" CASCADE;
