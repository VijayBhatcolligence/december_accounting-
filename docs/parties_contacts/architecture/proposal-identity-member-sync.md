# Proposal: workspace members for Aikyat Parties and Contacts — Identity's data, served by Control Plane

> **Status: Proposal, revised 2026-10-13** after the Identity team's review.
> Raised by Aikyat Parties and Contacts after a discussion with the Identity
> team on 2026-10-12. It is a **temporary** arrangement, explained below.
> **Identity builds nothing for it**: the members read is served by Control
> Plane, and is requested in PR #24.

## In short

Aikyat Parties and Contacts reads the members of each workspace **once a day,
one workspace at a time**, and keeps a copy. Until the intended HR-driven
workflow is running, **Identity's data is the master** for who is a member of
a workspace.

| | |
|---|---|
| **Per workspace** | One call per workspace, with `workspace_id` in every member row |
| **Served by Control Plane** | Identity's admin route stays closed. Control Plane serves the read behind the checks it already applies to every product read |
| **Product credentials** | Aikyat Parties and Contacts registers as a product and uses a short-lived service token |

---

## What Aikyat Parties and Contacts is

One Aikyat Foundation capability that keeps a workspace's shared knowledge of
**people and organizations** consistent across every product:

| | |
|---|---|
| **Parties** | People and organizations with business or legal standing: customers, suppliers, employees, the workspace's own company |
| **Contacts** | People, systems and organizational mailboxes that can be reached, with their routes, such as email |
| **Contactability** | Who may reach whom, and through which channel |

**It creates no data of its own.** Other modules supply it, and in return every
module can refer to the same person by one id.

## The problem it is solving now

The communication tools — Chat, Mail, Meet and Board — each keep their own
answer to *"who is this person"*, so the same person can be named differently in
each. In `aikyat-board` PR 119 they asked for a **shared people directory**:
given a workspace, return its people with a set of fields.

- They asked for **17 fields**; **13 are now agreed**.
- **7 of those belong to Identity** long term: 2 that Identity already serves,
  and 5 it does not hold yet. The 5 are proposed separately, in PR #20.
- **Aikyat Parties and Contacts serves the read.** To serve it, it first needs
  the people.

## The intended workflow — and why it is not running yet

```
HR takes on an employee
  └─▶ calls Aikyat Parties and Contacts with the details
        └─▶ P&C stores them, creates the person's ids, and returns them to HR

Identity creates the person's account, and shares its part with P&C.
Sales and procurement do the same for customers' and suppliers' people.
```

**HR, sales and procurement are not ready yet**, so nothing calls Aikyat
Parties and Contacts today.

## The temporary arrangement

Today, **Identity is where workspace members are actually added and revoked.**
So until the workflow above is running, Aikyat Parties and Contacts takes its
members from Identity's data.

**When HR, sales and procurement start feeding Aikyat Parties and Contacts, this
sync stops — and the records it created stay.**

---

## How the members are read

### Per workspace

The communication tools ask for one workspace at a time, and every workspace
gets asked, so Aikyat Parties and Contacts keeps the members of every workspace
where it is active. Once a day it asks for each workspace's members in turn.

The list of those workspaces comes from Control Plane, which is also where each
workspace's company comes from. Both are requested in PR #24.

### Served by Control Plane, not by Identity's admin route

Identity's `GET /api/identity/admin/v1/workspaces/{workspace_id}/members` has no
authentication in code; it is hidden only because the edge answers `404` for
the admin namespace. Opening it as it stands would open it to everyone, so
**it stays closed.**

Control Plane already verifies product service tokens, already allows a product
to read only the workspaces where that product is active, and shares the
database with Identity. So **Control Plane serves the members of one
workspace**, with revoked members and `principal_kind` included, behind those
same checks. The fields, and the order of the work, are in PR #24.

### What each member row carries

`workspace_id`, `principal_id`, `principal_kind`, `grant_status`, `granted_at`,
`revoked_at` on revoked rows, `display_name`, `primary_email` and
`principal_status`. **`workspace_id` stays in every row**: we check it against
the workspace we asked for, and refuse the whole answer if a row names another.

### Product credentials

Aikyat Parties and Contacts registers as a product, the way Mail, Time and
Reference did: a service principal `svc_parties_contacts`, with its credential
kept in our own secret store. Our service exchanges that credential at
Identity's `/oauth/token` for a short-lived service token, and sends the token
to Control Plane. **Nothing changes in Identity's code.**

---

## What happens to our copy

Aikyat Parties and Contacts keeps a copy, refreshed once a day, so each case
below says what happens to it.

| When | What happens to the record |
|---|---|
| **A member is revoked** | The person stays. Their membership period is closed on the revoke date, and the directory shows them as departed, so old messages and meetings still name them |
| **A revoked member is granted again** | The same person, with a new membership period |
| **A workspace leaves the list** — the customer switches Aikyat Parties and Contacts off, or the workspace is removed | The records stay unchanged, the daily sync stops reading that workspace, and **the read stops serving it**. A suspended workspace can come back, so nothing is deleted. Deleting a workspace's records will follow the platform's offboarding policy once there is one |
| **HR, sales and procurement start feeding us** | This sync stops. The records stay |

Nothing is ever written back to Identity or Control Plane.

## Who can read these records

| Who | How |
|---|---|
| **The communication tools** | Through one read, `GET /api/v1/workspaces/{workspace_id}/people`, one workspace per request. In v1 the caller presents **one shared secret**. There is **no per-viewer filtering**: whoever holds the secret can read any workspace. This is a known gap, written down in our plan |
| **After v1** | The read moves to **service tokens**, the same way Control Plane checks its callers: only registered products, and only for workspaces where they are active |
| **Nothing else** | No other product connects to our database. In staging and production our service will connect as a database role that is not a superuser, and every table holding a workspace's data is under row-level security by workspace |

## Not part of this request

- **PR #20's five profile fields** — name parts, profile picture, pronouns,
  timezone and locale. Separate, and long term.
- **Any change to how Identity creates or revokes members.**
- **Any change to Identity's code.**

## Why it matters now

**The communication tools are blocked on this read.** Thank you to the Identity
team for finding the shortest path.
