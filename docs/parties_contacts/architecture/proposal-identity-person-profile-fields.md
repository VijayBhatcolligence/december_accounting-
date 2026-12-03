# Proposal: Aikyat Identity owns seven person-profile fields

> **Status: Proposal.** Raised by Aikyat Parties and Contacts for review by
> Aikyat Identity. It changes no approved model, schema or API, in either
> product. It asks for a decision on where five fields belong.

## Decision proposed

Of the thirteen fields the communication products need about a person, **seven
are identity facts and belong to Aikyat Identity.**

Identity already serves **two** of them. **Five are not in its schema, and we
propose that Identity hold them.**

| | |
|---|---|
| **Already served** | `principal_id`, workspace status |
| **Proposed as Identity's** | name parts, `profile_picture`, pronouns, timezone, locale |

---

## Why this proposal exists

[`aikyat-board` PR 119](https://forge.aikyat.com/aikyat/aikyat-board/pulls/119)
asks for a shared people directory: given a `workspace_id`, return the people
with the fields each communication product needs to show and reach them.

**Aikyat Parties and Contacts assembles that answer.** We hold the contact
identity and the routes; every other field we **fetch from the module that owns
it, and never copy.** A copy of a fact owned elsewhere is a second truth that
drifts silently, with nothing to signal it.

So before the read can be built, each field needs one owner. This is that
division, and this proposal covers Identity's part of it.

### The thirteen fields

| # | Field | Owner |
|---|---|---|
| 1 | `contact_id` | Parties and Contacts |
| 2 | `principal_id` | **Identity** |
| 3 | Kind — person, system, destination | Parties and Contacts |
| 4 | Status in the workspace | **Identity** |
| 5 | Rendered name | Parties and Contacts |
| 6 | Name parts — given, family, preferred | **Identity** |
| 7 | Email | Parties and Contacts holds the route |
| 8 | `profile_picture` | **Identity** |
| 9 | Pronouns | **Identity** |
| 10 | Position | HR |
| 11 | Timezone | **Identity** |
| 12 | Locale | **Identity** |
| 13 | Workspace membership — internal or external | Parties and Contacts |

**Parties and Contacts 5 · Identity 7 · HR 1.**

Four further fields from the original request — location, bio, preferred
channel and activated apps — are not in this list. They are either awaiting
clarification from the communication products, owned by Control Plane, or ours
and not yet designed. **None of them is proposed as Identity's.**

---

## Group Y — fields Identity already serves

| # | Field | Identity source | Notes |
|---|---|---|---|
| 2 | `principal_id` | `principal.principal_id` | We map it to our `contact_id` through our own `principal_binding`. Nothing is asked of Identity. |
| 4 | Status in the workspace | `workspace_grant.grant_status` | The requested value *departed* means **left this workspace**, which is a grant fact, not an account fact. Identity already models the two separately, which is exactly what the products need. |

**Nothing is requested for these two.** They are listed so the division is
complete and so it is clear we are not asking Identity for anything it already
provides.

---

## Group Z — fields we propose Identity hold

Five fields, each a standard identity claim.

| # | Field | OIDC claim | SCIM 2.0 attribute |
|---|---|---|---|
| 6 | Name parts | `given_name`, `family_name`, `nickname` | `name.givenName`, `name.familyName`, `nickName` |
| 8 | `profile_picture` | `picture` | `photos` |
| 9 | Pronouns | — *(no standard claim)* | extension attribute |
| 11 | Timezone | `zoneinfo` | `timezone` |
| 12 | Locale | `locale` | `preferredLanguage` |

### 6 · Name parts — given, family, preferred

**What needs it.** Sorting a directory by family name. Addressing a person
correctly in generated text. Rendering initials.

**Why a single rendered name is not enough.** A display string cannot be split
back into parts reliably. *"Dr. Priya Nair"*, *"Nair Priya"* and a mononym each
split differently, and no rule works across naming conventions. Splitting at
read time produces a different answer in every product that tries.

**Why Identity.** It is what the person says their own name is — self-asserted,
and the same in every product. Both standards place it on the user record:
OIDC as `given_name` / `family_name`, SCIM as `name.givenName` /
`name.familyName`, with `nickName` for the preferred form.

### 8 · `profile_picture`

**What needs it.** Every surface that lists people renders an avatar.

**Why it cannot be left to each product.** Without one source, each product
invents its own fallback, and the same person looks different in Chat than in
Mail.

**Why Identity.** The person uploads it about themselves. It belongs to the
account, not to any one product. OIDC `picture`, SCIM `photos`.

### 9 · Pronouns

**What needs it.** Products generate text about people — notifications,
summaries, invitations. Getting a person's pronouns wrong is a visible and
personal error.

**Why not HR's `gender`.** They are different facts. `gender` is a statutory
and payroll attribute recorded by the employer; pronouns are what the person
asks to be used. Reading one as the other would be wrong, and would leave every
person outside the business empty.

**Why Identity.** Self-declared, in the same category as a preferred name.
Neither OIDC nor SCIM defines a pronoun claim, so this one is an **extension
attribute** — which is what SCIM extensions exist for.

### 11 · Timezone

**What needs it.** A calendar cannot propose a meeting time without it. A
notification delivered at 3am is a defect, not a preference.

**Why Identity.** It is declared by the person about themselves, and one value
serves every product. Held per-product it drifts, and the products disagree
about when to reach the same person. OIDC `zoneinfo`, SCIM `timezone`.

### 12 · Locale

**What needs it.** Rendering language, in every product surface and every
generated message.

**Why now rather than later.** It is far cheaper to carry one field from the
start than to retrofit it after several products have each shipped their own
language setting and their own place to store it.

**Why Identity.** A person's language preference follows the person, not the
product. OIDC `locale`, SCIM `preferredLanguage`.

---

## Why these five are identity facts

The test we applied to every one of the thirteen fields:

> **Is this something the person asserts about themselves, or something the
> business asserts about them?**

Self-asserted facts belong with the account, because they are the same in every
product and the person is the only correct source. Business-asserted facts
belong with the module that makes the assertion.

All five of these are self-asserted. None of them is specific to one product,
and none of them changes because of anything the business decides.

### The standards agree

The sign-in protocol itself already defines most of them. **OIDC standard
claims:**

```
sub · name · given_name · family_name · middle_name · nickname
preferred_username · profile · picture · website
email · email_verified · phone_number · phone_number_verified
gender · birthdate · zoneinfo · locale · address · updated_at
```

**SCIM 2.0** — the provisioning standard Okta, Microsoft Entra and Google
Workspace all speak:

```
userName · name{givenName, familyName, middleName, formatted} · displayName
nickName · profileUrl · title · userType · preferredLanguage · locale
timezone · active · emails · phoneNumbers · photos · addresses
groups · entitlements · roles
```

Every field in Group Z except pronouns is a named attribute in both standards.
**This is not a new category of data for an identity system to hold. It is the
normal content of one.**

---

## Why not Parties and Contacts

Our rule is that we hold what relates to parties and their contacts — **what
identifies a contact, and how to reach one.**

None of these five does either. A route works whether or not we know a person's
timezone or pronouns. Timezone tells a product *when it is reasonable to use*
a route, which is a different question from *what the route is*.

There is also a practical reason. If we held them as a convenience, several
products would integrate against us for them, and moving them to Identity later
would cost exactly what adding them now avoids.

## Why not HR

**HR can only ever hold employees.** All five fields would be empty for a
customer's or a supplier's person — and the communication products need those
people too. Mail in particular is asking for them explicitly.

They are also not employment facts. HR records what an employer asserts about a
worker: position, reporting line, employment status, shift. These five are what
a person asserts about themselves.

## Where the line falls — what we are *not* claiming

SCIM lists `title`, and we are **not** asking Identity for it. In Aikyat that
is **HR's `employees.position`** — the org-chart designation, assigned by the
employer. An employment fact, so it stays with HR.

Likewise we are not proposing Identity hold:

| Field | Where it belongs |
|---|---|
| Position | **HR** — assigned by the employer |
| Workspace membership — internal or external | **Parties and Contacts** — a grant says a person *can sign in*, not that they *work for us*. A supplier's representative given product access has a grant and is still external |
| Email route | **Parties and Contacts** — we hold routes for people with no account at all |
| Activated apps | **Control Plane** — already modelled there |
| Preferred channel | **Parties and Contacts** — contactability, ours to design |

**A field being in the SCIM list is not our argument.** The argument is that
the person is the source. Where the business is the source, the field stays
with the business module, even when a standard happens to list it.

---

## What happens until this is decided

Those five fields return **`null`**, and `null` means *not known*.

We will **not** stand them in. A temporary copy of a fact that belongs
elsewhere becomes a second truth, and nothing signals when it has drifted. The
read works without them, and it improves the moment Identity can answer.

## What we are asking for

1. **A decision** on whether these five fields are Identity's.
2. If yes, **that Identity hold them** — as a profile record on the principal,
   shaped however Identity prefers. We are proposing ownership, not a schema.
3. **A read** that returns them for the people of a workspace.

Point 3 depends on a separate matter already in discussion: products cannot
authenticate to Identity as themselves today, so no cross-product read is
reachable regardless of which fields exist. **That is tracked separately and is
not part of this proposal.**

---

## Summary

| | Fields | Asked of Identity |
|---|---|---|
| **Group Y** | `principal_id`, workspace status | Nothing — already served |
| **Group Z** | name parts, `profile_picture`, pronouns, timezone, locale | **Hold these five** |

Five fields, four of which are named attributes in both OIDC and SCIM, and one
of which is a standard extension. Each is a fact the person asserts about
themselves, which makes the account the only correct home for it.
