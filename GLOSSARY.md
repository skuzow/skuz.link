# skuz.link

A URL shortener: Users sign in, create Links and share their Short URLs, and every Visitor who opens one is redirected.

## Language

### Links

Creating and managing Links, and redirecting Visitors.

**Link**:
A User's pairing of a Slug with a Redirect URL. It stays the same Link when its Slug changes.
_Avoid_: short link, URL

**Slug**:
The case-insensitive path after `skuz.link/` that picks out one Link.
_Avoid_: short path, alias, name, key

**Reserved slug**:
A Slug kept for skuz.link's own pages. No Link can use it, and it never redirects.
_Avoid_: blocked slug, forbidden slug

**Slug mark**:
A small pixel picture drawn from a Slug, which helps tell Links apart at a glance. It follows the Slug, so changing the Slug changes the mark, and two Slugs can share one. The mark's colour also stands for its Link wherever the Link is shown on its own, such as its Statistics.
_Avoid_: identicon, avatar, Link colour

**Short URL**:
The address people share: `skuz.link/` followed by a Slug. When a Link's Slug changes, its old Short URL stops working, and any User can take the old Slug.
_Avoid_: short link

**Redirect URL**:
The http(s) address a Link sends Visitors to.
_Avoid_: destination, target, long URL

**Redirect**:
Sending a Visitor from a Short URL on to its Link's Redirect URL.

**Owner**:
The User who created a Link. Only the Owner can list or edit it, and only the Owner can delete it unless it breaks the Terms of use.
_Avoid_: creator, author

**Example Link**:
A Link the landing page shows and lets Visitors copy. Each one must exist in production, owned by whoever runs skuz.link, because Copy hands out its Short URL.
_Avoid_: demo link, sample link

**Visitor**:
A person who opens a Short URL, signed in or not.

**Click**:
A Redirect served to a Visitor or a Bot. Repeat visits count; checks that only ask whether a Short URL exists do not.
_Avoid_: visit, hit, view

**Click count**:
How many Clicks a Link has had since it was created, Bots included. Deleting old Clicks never lowers it. Statistics labels it "Lifetime Clicks".
_Avoid_: total clicks

**Bot**:
A program that opens a Short URL by itself, such as a link-preview fetcher, a crawler or a script. Its Clicks count, but they are kept apart from people's.
_Avoid_: robot, crawler, spider

**Referrer**:
The site a Visitor came from, as their browser reports it. skuz.link keeps only its host. A Click with no Referrer is Direct.
_Avoid_: source, origin

**Statistics**:
A Link's page where its Owner sees when and where its Clicks came from. Only the Owner can open it.
_Avoid_: stats, analytics, dashboard, insights

### Auth

Users, how they sign in, their Sessions, and Bans.

**User**:
A person who signs in to skuz.link and can own Links.
_Avoid_: member, customer

**Account**:
A User's own place on skuz.link, holding their name, Sessions, Connected accounts and Links. It is not a Connected account, and deleting it deletes the User.

**Provider**:
A service Users sign in with: Google or GitHub.

**Connected account**:
An account at a Provider that a User signs in with. A User can have several.
_Avoid_: linked account

**Session**:
One signed-in browser of a User, which the User can revoke.
_Avoid_: device, login

**Ban**:
Shutting out a User who broke the Terms of use seriously or repeatedly. A banned User can't sign in again, and all their Links are deleted.
_Avoid_: block, suspension

### Legal

The Legal documents that say who runs skuz.link, how it handles personal data, and what Users agree to.

**Legal document**:
The Legal notice, the Privacy policy or the Terms of use. The Spanish version prevails over any translation.
_Avoid_: legal page, legal text

**Legal notice**:
The Legal document that says who runs skuz.link and how to contact them.
_Avoid_: imprint, impressum

**Privacy policy**:
The Legal document that explains which personal data skuz.link processes, why, for how long, and people's rights over it, cookies included.
_Avoid_: privacy notice, cookie policy

**Terms of use**:
The Legal document that sets the rules a User accepts by signing in: what Links may point to, and what happens to Links and Users that break them.
_Avoid_: terms of service, ToS, terms and conditions
