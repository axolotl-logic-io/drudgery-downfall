# Grimoire members

The conventions for these cases are in [the index](README.md#conventions). A grimoire's owner, or any member, invites people by email; everyone who accepts shares its passages.

## use_case_invite_to_grimoire

The user invites someone to work on a grimoire with them.

- **Prerequisites:** [`use_case_open_grimoire`](library-and-grimoires.md#use_case_open_grimoire), as the grimoire's owner or a member.
- **Steps:**
  - The user chooses the Members icon beside Grimoire settings on Overview. Invite by email comes first, followed by the owner and the other members, each with a seal bearing their initial.
  - Under Invite by email, they type an address and choose Invite.
- **Outcome:** a notification at the bottom says the invitation was sent, and Members lists the address as invited, not accepted yet: always the address, never an existing account's name. Focus returns to the address field. An email holding an acceptance link reaches the address. It invites them to "the grimoire", names the owner when a member invites, passages what everyone shares, and says when an account was set aside for the address. If the address had no account, it now has an invited account, before anyone opens the email. An address that already has an account keeps it, with its name and sign-up unchanged. Inviting the same address to another grimoire uses the same account. Inviting the owner or a member again changes nothing, says they are already in the grimoire and keeps the address in the field. Inviting a pending invitee again sends a fresh link. Pending invitees, removed members and other users can't invite anyone to the grimoire.
- **Variations:**
  - The address isn't one: the form says so, keeps it, and nothing is sent.
  - The user has sent 20 invitations in the last hour: the form says the limit is 20 an hour and keeps the address. Only invitations that went out count.
  - The email fails: the invitation stays pending and the form says to invite again to resend it.
- **Next:**
  - `use_case_join_grimoire_by_link`: the invitee follows the link.
  - `use_case_accept_pending_grimoire`: the invitee accepts from the Library.
  - `use_case_remove_grimoire_member`: the user changes their mind.

## use_case_join_grimoire_by_link

The invited person follows an invitation's acceptance link.

- **Prerequisites:** `use_case_invite_to_grimoire`, less than 7 days earlier.
- **Steps:**
  - The person opens the link from the email. The page names the grimoire and who invited them.
  - If their account was created by the invitation, they enter a name.
  - They choose Continue.
- **Outcome:** the browser is signed in as the invited account and the grimoire opens. Only that grimoire is accepted: any other invitation stays pending. An invited account has completed sign-up and keeps the name it gave; an existing user keeps theirs. Opening the link alone accepts nothing and signs no one in. The link works once: after acceptance, a fresh invitation, withdrawal or signing out everywhere, it says it no longer works, then, on its own line, that a still-pending invitation waits at the top of the Library. It names no grimoire. It offers Log in to a signed-out browser and Open Library to a signed-in one.
- **Variations:**
  - The browser is signed in as someone else: the page says which address the invitation is for, and continuing signs the browser in as that account.
  - An invited account asks for an ordinary sign-in link instead: continuing from it asks for a name, completes sign-up and opens the Library, with the invitation still pending.
- **Next:**
  - `use_case_accept_pending_grimoire`: accept another invitation.

## use_case_accept_pending_grimoire

The user accepts or declines a grimoire invitation from the Library.

- **Prerequisites:** `use_case_invite_to_grimoire`, with the user as the invitee, signed in.
- **Steps:**
  - In the Library, each grimoire they are invited to is a notice at the top, naming the grimoire and who invited them.
  - They choose Accept, or Decline, on one grimoire.
- **Outcome:** after Accept, a notification at the bottom says they joined and names the status the grimoire now has, such as Active. Its link opens the grimoire with all its passages. After Decline, the notification confirms the decline and the grimoire stays closed to them. Either way, its notice goes, focus moves to the invitations, and every other invitation stays. Before acceptance, a notice shows only the grimoire's name and inviter, and the grimoire's page can't be found. Accept and Decline work with the keyboard and fit a 320 px phone screen, beneath the grimoire's name.
- **Variations:**
  - The invitation was withdrawn or answered elsewhere: the page says it is no longer available, and its notice goes without a reload.
- **Next:**
  - [`use_case_open_grimoire`](library-and-grimoires.md#use_case_open_grimoire): work on the grimoire.

## use_case_grimoire_member_access

Everyone in a grimoire shares it; no one else sees it.

- **Prerequisites:** `use_case_accept_pending_grimoire` or `use_case_join_grimoire_by_link`.
- **Steps:** the owner, a member, a pending invitee, a removed member and another user each try to open the grimoire, see its images and change its passages, including through direct addresses.
- **Outcome:** the owner and members read and change the grimoire and its passages. A pending invitee, a removed member and another user see nothing, exactly as of a grimoire that doesn't exist, and change nothing. The owner and members can choose Join to fight the grimoire’s monster together. Membership never opens a member's other grimoires.
- **Next:**
  - `use_case_grimoire_member_powers`: manage the grimoire together.

## use_case_grimoire_member_powers

A member manages the grimoire as its owner does.

- **Prerequisites:** `use_case_grimoire_member_access`, as a member.
- **Steps:** the member renames the grimoire, deletes and restores it, invites someone, and removes another member.
- **Outcome:** each change takes effect for everyone in the grimoire. The owner retains access, including when someone deletes the grimoire. A request to remove the owner is refused. Wherever grimoires are listed or chosen (the Library table and search results, and the Quick Add choice), a multi-user grimoire is marked "Shared", or "Shared by" its owner's name for a member, so it can't be mistaken for a private grimoire of the same name.
- **Next:**
  - `use_case_remove_grimoire_member`: someone leaves the grimoire.

## use_case_remove_grimoire_member

Someone in a grimoire removes a member or an invitation, or a member leaves.

- **Prerequisites:** `use_case_grimoire_member_access`.
- **Steps:**
  - In Members, the user chooses Remove beside a member and confirms. They can withdraw an invitation with Withdraw, or choose Leave grimoire and confirm to leave.
- **Outcome:** a removed member, or one who left, loses access to the grimoire. Leaving opens the Library, where the status line names the grimoire they left and takes focus. On a phone or tablet the Remove and Leave questions open above the Members section and hold focus until answered. Their contributions stay. A withdrawn invitation disappears from the invitee's Pending, and its link stops working. Anyone in the grimoire can invite them again.
- **Next:**
  - `use_case_invite_to_grimoire`: invite them again.
