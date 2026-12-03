# Proposal: Control Plane shares workspaces, their companies and their members with Aikyat Parties and Contacts

> **Status: Proposal, revised 2026-10-13** after the Control Plane team's
> review. Raised by Aikyat Parties and Contacts for Aikyat Control Plane,
> alongside PR #23. It is part of the same **temporary** arrangement.
>
> **Superseded in shape on 2026-10-16: two routes instead of the three below**,
> KM's recommendation, agreed with the Control Plane team:
> `GET /api/v1/control/workspaces` (the workspaces where the caller is active,
> with `activated_at`) and `GET /api/v1/control/workspaces/{workspace_id}/directory`
> (one object: `workspace`, `legal_entities`, `workspace_legal_entity_memberships`,
> `members`, `active_products`). Every field below is still there, with the same
> names; the company and the members now come from one read. Our policy class
> allows exactly these two routes.

## In short

Once a day, Aikyat Parties and Contacts reads, for each workspace where it is
active, **the company the workspace runs** and **the workspace's members**.
Control Plane serves all three reads behind the checks it already applies to
every product read.

| What we ask | |
|---|---|
| **A list of the workspaces where the calling product is active** | New. With `workspace_id` and `created_at` |
| **The existing read-one** | `GET /api/v1/control/workspaces/{workspace_id}`. Nothing to build: it already returns the company fields |
| **A members read for one workspace** | New. Identity's data, moved here from PR #23 |
| **Authorization** | A product service token. Aikyat Parties and Contacts registers as a product |

---

## What Aikyat Parties and Contacts is

One Aikyat Foundation capability that keeps a workspace's shared knowledge of
**people and organizations** consistent across products. **It creates no data
of its own**: other modules supply it, and every module can then refer to the
same person or company by one id.

## The problem it is solving now

The communication tools — Chat, Mail, Meet and Board — each keep their own
answer to *"who is this person"*. In `aikyat-board` PR 119 they asked for a
**shared people directory**: given a workspace, return its people with an agreed
set of fields. Aikyat Parties and Contacts serves that read.

Until the modules that should feed it are ready, it takes its data from the
modules that are already running: **workspaces, their companies and their
members, all served by Control Plane**.

---

## The daily sync

```
once a day:
  1. Control Plane: the workspaces where Aikyat Parties and Contacts is active
  2. for each workspace:
       a. Control Plane: the workspace and its companies  → a Party + operated_party
       b. Control Plane: the workspace's members          → the people
```

**Why workspace by workspace.** The communication tools ask for one workspace at
a time, and every workspace gets asked. Aikyat Parties and Contacts stores the
members of every workspace where it is active, and filters by workspace when a
tool asks.

**Why "where the product is active", not all workspaces.** A product holds one
token for all customers, so no product token gets a route that lists every
workspace (rule CP-05). Aikyat Parties and Contacts is a shared product,
activated in every workspace, so its own list is the full list. A new workspace
appears the moment it is activated. A customer who switches us off drops out
of it, and we stop syncing and serving that workspace (PR #23 says what happens
to the records).

**The order is already guaranteed.** Identity's grants and invitations reference
`control_plane.workspace`, so a workspace exists in Control Plane before any of
its members exist in Identity.

---

## What we need from Control Plane

### 1. The workspaces where the calling product is active — new

The calling product's own list, scoped by its token: `workspace_id` and
`created_at`.

### 2. The existing read-one — nothing to build

`GET /api/v1/control/workspaces/{workspace_id}` already returns
`legal_entity_id`, `legal_entity_name`, `participation_type` and
`membership_status`, and product tokens can already call it for workspaces where
the product is active.

### 3. The members of one workspace — new

`GET /api/v1/control/workspaces/{workspace_id}/members`, or the path you choose.
**Revoked members included**, with one row per person per workspace. Timestamps
in UTC with an offset.

This is Control Plane reading tables Identity owns. It is **temporary by this
proposal's own terms**: it ends when HR, sales and procurement feed Aikyat
Parties and Contacts.

### 4. Access and authorization

Aikyat Parties and Contacts gets its own policy class with **exactly these three
routes**, and the tenant rule covers it, with the list scoped to the calling
product.

Our service gets its token the way Mail, Time and Reference do: it calls
Identity's `/oauth/token` with `grant_type=client_credentials` and our
credential, and receives a short-lived `aikyat-service+jwt`. Our sync already
does this exchange.

**Reach needs no change:** from outside the cell, `/api/v1/control/*` on staging
answers `401`, not `404` — it is reachable and token-gated.

---

## Exactly the fields we need

| Field | From | Why we need it |
|---|---|---|
| `workspace_id` | the workspace list | which workspaces to sync |
| `created_at` | the workspace list | to tell which workspaces are new — helpful, not required |
| `legal_entity_id` | the read-one | to match each company with its membership |
| `legal_entity_name` | the read-one | the company's legal name, stored on its Party |
| `participation_type` | the read-one | to find the operating company — only `operating_entity` |
| `membership_status` | the read-one | to use only an `active` operating company |
| `workspace_id` | each member row | checked against the workspace we asked for |
| `principal_id` | each member row | the link between the person and their Identity principal |
| `principal_kind` | each member row | `human` or `agent` |
| `grant_status` | each member row | `active` or `revoked`: current or departed |
| `granted_at` | each member row | when the membership began |
| `revoked_at` | each member row, revoked rows | when the membership ended |
| `display_name` | each member row | the person's name, as shown |
| `primary_email` | each member row | the person's email route |
| `principal_status` | each member row | to warn when a deactivated person still holds an active grant |

**Nothing else.** Read-only, once a day. **Nothing is written back to Control
Plane or Identity**, and nothing changes in how either creates workspaces or
members.

---

## The order of the work

1. **Register** Aikyat Parties and Contacts as a product: the service principal
   `svc_parties_contacts`, its row in Identity's service registry and its line
   in Control Plane's policy map. Our side stores the credential in our own
   secret store.
2. **Activate** Aikyat Parties and Contacts in every workspace.
3. **Control Plane ships** the workspace list and the members read.
4. **Aikyat Parties and Contacts syncs** once a day.

---

## Later — not part of this request

- **Workspaces running several companies.** v1 handles one operating company
  per workspace. For an `operating_group`, Aikyat Parties and Contacts must
  remember each company's `legal_entity_id`, which its model has no place for
  yet — a change on our side.
- **Companies recorded in two places.** Control Plane's `legal_entity` and
  Aikyat Parties and Contacts' Parties both record which companies exist. Long
  term, Parties and Contacts would own the company's identity and Control Plane
  would refer to it by `party_id`. Worth discussing once v1 is out.

## Why it matters now

**The communication tools are blocked on the people directory**, and these three
reads are what let Aikyat Parties and Contacts serve it. Thank you to the
Control Plane team for checking every point against the code.
