# Proposal: Recharter Aikyat Business Core as Aikyat Parties and Contacts

> **Status: Historical proposal — accepted in principle and promoted at L0/L1 on 2026-10-02.**
>
> The governing authorities are now the [Product Charter](ra-aikyat-business-core.md)
> and [L1 Boundary Map](seams-aikyat-business-core.md), derived from the approved
> `aikyat-concept` portfolio decision. The detailed alternatives and model ideas
> below remain design input only; promotion of the product shape did not approve
> schemas, identifiers, APIs, policy mechanics, migration, or implementation.

## Decision proposed

Rename and recharter **Aikyat Business Core** as **Aikyat Parties and
Contacts**, one Aikyat Foundation capability with three internally distinct
modules:

1. **Parties** records the people and organizations that bear business or legal
   standing, rights, or obligations.
2. **Contacts** records the people, organizational destinations, and
   systems that may be reached or may perform attributable actions, together
   with their routes, handlers, Party associations, preferences, and the
   consent records this capability directly administers.
3. **Contactability** answers which Contacts a particular user may reach,
   through which channels and in which business context. It composes the
   capability's own facts with decisions and facts supplied by adjacent
   authorities.

The modules have different lifecycles and stewardship rules, but they do not
need separate product boundaries. They share one product authority, one
coherent user experience, and governed internal references.

## Explicit supersession if approved

Approval of this proposal supersedes the following current decisions while
preserving their documents as historical records with supersession notes:

- the **Aikyat Business Core** product name and boundary recorded in
  `aikyat-concept/architecture/adr-aikyat-business-core-scope.md`;
- the statement in that ADR that Contact is only a user-facing convenience;
- the rule in that ADR that every projection combining contact facts with HR,
  grants, denies, or policy must sit outside the product boundary;
- the statement in
  `aikyat-concept/architecture/unified-business-interaction/02-ontology.md`
  that `Contact` itself is an authorized projection; and
- persistent `Actor` and `ActorRef` wherever this proposal replaces them with
  Person or System `ContactRef`. Actor remains a contextual Activity role.

This supersession changes product placement, not source authority. HR retains
HR facts; Authorization retains grants, denies, barriers, and cross-cutting
policy evaluation; communication products retain their product-specific state
and enforcement. Contactability composes their supplied facts and decisions
without moving them into the Parties or Contacts registries.

## Foundation in eight rules

1. Party and Contact are the only identities visible outside the capability.
   One private Anchor holds the canonical identifier and immutable identity kind
   beneath them.
2. Party kinds are Person and Organization.
3. Contact kinds are Person, System, and Destination.
4. Every Person is a Contact. A Person with Party standing has a Party record
   with the same identifier as the Person Contact.
5. Every Organization is a Party and never a Contact. The Contacts experience
   presents an Organization through a projection over its Party record and
   related Contacts.
6. Every non-person Contact has exactly one accountable Party. A Person is
   accountable for themselves.
7. A Destination may be associated with another Party as a route, but it never
   represents that Party. Representation requires something capable of acting.
8. Every accepted ContactPoint belongs to a Contact. Only Person and System
   Contacts may perform attributable actions; Destination Contacts never do.

## Why change

The present Business Core charter was shaped around a reusable reference
registry. Once business communication becomes a peer of business operations,
the everyday product question becomes simpler and broader:

> **Who or what does this business deal with, and who or what can its users
> reach in order to conduct that business?**

Keeping Parties and Contacts in separate capabilities creates two difficult
seams without creating corresponding business value:

- the same real person may be both a business Contact and a Party in their own
  right; and
- operational representation, shared destinations, and contact routes must be
  understood beside the Party for which they are used.

One capability removes cross-product identity coordination from these ordinary
cases. The different rates of change of legal facts and contact facts are
preserved through modules, stewardship, and contracts rather than through a
product boundary.

The recharter also replaces internal ontology-first presentation with a product
story an SMB can understand: **Parties and Contacts**.

## Start from the Aikyat Contacts experience

An Aikyat user opens Contacts to find the business-relevant people and
destinations available to them. The experience may include:

- a person, such as Priya at Acme;
- an organization card composed from the Party and its related Contacts;
- a named organizational destination, such as Acme Accounts Payable or Acme
  Reception;
- an interactive system, such as a procurement agent or voice agent; and
- a user-scoped business contact imported from a phone or another source.

A Contact view may show:

- the Parties and business capacities with which the Contact is associated;
- the accepted routes through which the Contact can be reached;
- the people or systems handling an organizational destination;
- which channels are possible, permitted, preferred, and currently available;
  and
- the evidence or explanation appropriate to the viewer for those answers.

The same capability serves narrower consumers. The Contacts application asks,
"How may I reach this Contact?" Chat asks, "Which Contacts may I chat with?"
Meet asks the corresponding question for calls or meetings. Business operations
may use the same contactability answer while completing an order, invoice,
service, or procurement workflow.

## Logical-model delta

The current authoritative MEP is recorded in
[`../model/logical-model.md`](../model/logical-model.md). This proposal changes
that model conceptually as follows; it does not describe a migration because no
implemented or persisted model exists yet.

| Current logical model | Proposed logical model |
|---|---|
| Anchor is an architectural entity holding kind and display name | Anchor is private identity machinery holding canonical identity, immutable kind, workspace isolation, and identity-wide lifecycle or merge state; display name moves to the typed facet |
| Party and Actor are typed capabilities of Anchor | Party and Contact are the only public typed identities; Person may have both on the same Anchor |
| Party's shared primary key is named `anchor_id` | Party exposes `party_id`, which is both its primary key and a foreign key to `anchor.anchor_id` |
| Actor covers Person and SystemActor | Contact covers Person, System, and Destination; actor becomes an Activity role |
| ContactPoint belongs directly to Anchor | ContactPoint belongs to Contact; RouteUse states the business capacity in which the route applies |
| Handler connects Actor to ContactPoint | Handler connects a Person or System Contact to a Destination Contact, optionally scoped to a ContactPoint |
| Principal binding resolves to Actor | Principal binding resolves to a Person or System Contact |
| No common contactability module | Contactability composes the registries with adjacent policy and context inputs |

The corresponding shared-primary-key shape is:

```text
anchor.anchor_id
  ├── party.party_id      PK, FK → anchor.anchor_id
  └── contact.contact_id  PK, FK → anchor.anchor_id
```

For a Person with both facets,
`anchor.anchor_id = party.party_id = contact.contact_id`. Organization Anchors
have only Party; System and Destination Anchors have only Contact.

## Foundational concepts

### Public identities and the private Anchor

**Party and Contact are the only identities visible outside the capability.**
Internally, a small private Anchor holds the canonical identifier to which each
Party or Contact record is attached. Anchor is implementation machinery for
identity integrity, not a third business concept.

Anchor must never appear in a public API, event, partner-facing document,
or consuming product vocabulary. There is no public `AnchorRef` or generic
subject query. Consumers use typed references:

- `PartyRef(pc_123)` means the Party facts and standing of that identity; and
- `ContactRef(pc_123)` means the interaction identity and Contact facts of that
  identity.

Both references carry the same canonical identifier when they denote the same
Person. Their types preserve the consumer's intent and prevent Contact
association from being mistaken for Party standing.

At a high level, the records are:

| Record | Key fields and purpose |
|---|---|
| private Anchor | `anchor_id`, `workspace_id`, immutable `anchor_kind` (`person`, `organization`, `system`, or `destination`), and lifecycle and merge/redirect metadata; never exposed outside the capability |
| Party | `party_id` as PK and FK to `anchor.anchor_id`, `party_kind` (`person` or `organization`), and Party standing and legal facts |
| Contact | `contact_id` as PK and FK to `anchor.anchor_id`, `contact_kind` (`person`, `system`, or `destination`), interaction presentation, and for non-person Contacts an `accountable_party_id` |
| ContactPoint | `contact_point_id`, `contact_id`, channel, value, and effective period |
| Handler | `destination_contact_id`, `handler_contact_id`, scope, and effective period |
| Party association | `association_id`, `contact_id`, `party_id`, capacity, scope, and effective period |
| RouteUse | `route_use_id`, `contact_point_id`, optional `association_id`, purpose or scope, and effective period |
| Representation | a Person or System `contact_id`, `party_id`, authority scope, and effective period |
| Principal binding | Identity `principal_id` to a Person or System `contact_id`, with assurance and lifecycle |

Only a Person may have both a Party record and a Contact record on the same
Anchor. A System or Destination Contact can never acquire Party
standing, and an Organization Party can never acquire a Contact record.
`anchor_kind` makes these structural constraints rather than conventions: Party
may attach only to a Person or Organization Anchor, Contact may attach only to
a Person, System, or Destination Anchor, and only a Person Anchor may carry
both facets.

The creation rules are asymmetric because the underlying realities are
asymmetric:

- every Person is first represented as a Person Contact on one Anchor;
- when that Person gains Party standing, the Party record is added to the same
  Anchor in the same governed transaction;
- creating a Person Party from an external business fact creates or reuses the
  Person Contact and adds the Party record atomically;
- every Organization is a Party on its own Anchor; and
- a named organizational destination such as Accounts Payable receives its own
  Contact identity and one accountable Party.

The overlap does not duplicate ordinary identity facts. For a Person, the
Contact record owns the Person's interaction identity and presentation; the
Party record adds only standing and Party-specific legal or business facts. For
an Organization, the Party record owns organizational identity and the Contacts
experience composes it with its related Destination, Person, and System
Contacts. A legally significant name and a Contact display name may both exist
because they have different meanings, not because each module copied the
other.

Examples:

| Reality | Party record | Contact record | Identity result |
|---|---|---|---|
| Priya handles purchasing for Acme but has no standing of her own | None | Person Contact `pc_priya` | The Contact links to Acme Party; no Priya Party is invented. |
| Ramesh supplies the business personally | Person Party `pc_ramesh` | Person Contact `pc_ramesh` | One Person identity with both typed records. |
| Acme Ltd. with no accepted route | Organization Party `pc_acme` | None | A Party may exist without being currently contactable. |
| Acme shown in Contacts | Organization Party `pc_acme` | Its related Contacts | The UI projects one organization card; it creates no Organization Contact. |
| Acme Accounts Payable | None | Destination Contact `pc_acme_ap` | Acme is accountable for the destination, which routes for Acme. |
| Procurement voice agent | None | System Contact `pc_voice_agent` | One Party is accountable for it; acting for another requires representation. |

Identity matching remains epistemic. Matching names, emails, phone numbers, or
other evidence may propose that two records denote the same Person or
Organization, but it must not silently unify them. A governed acceptance or
merge operates once at the Anchor, carries all of that Person's Party
and Contact records together, and preserves redirects for existing typed
references.

Person and Organization are typed Party kinds. Person, System, and Destination
are typed Contact kinds. The simplification does not create an unconstrained
property bag: kind-specific invariants and capability-specific facts remain
explicit. The private Anchor owns identity continuity only; it carries no
business semantics beyond the immutable kind required to enforce identity
shape.

### Party

A **Party** is a person or organization with accepted business or legal
standing, rights, or obligations of its own.

- Every recorded Organization is a Party.
- A Person becomes a Party when the first accepted standing fact gives that
  Person rights or obligations of their own.
- Employment by an operated Party normally provides such standing. Employment
  by an external Party does not do so by itself; an external worker becomes a
  Party only when another accepted fact gives them rights or obligations toward
  an operated Party.
- Party standing does not make the Party reachable and does not grant access or
  authority.

The Parties module owns reusable legal and business identity, standing,
registrations, sites, trade names, and Party-to-Party relationships admitted by
the product boundary. Specialist workflows remain with their professional or
operational domains.

### Contact

A **Contact** is a stable business-interaction identity that may be reached,
may perform attributable actions, or may do both.

A Contact may denote:

- a Person;
- an attributable System, whether reachable or outbound-only;
- a named organizational destination such as Accounts Payable, Purchase
  Orders, Reception, or Customer Support.

Not every Contact is a Party. Not every Party has exactly one Contact. A Party
may have several Contacts, and a Contact may be associated with several Parties
or business capacities.

A Person who is both a Contact and a Party has one semantic identity and the
same identifier in both typed records. Contact-to-Party association connects a
Contact to another Party for which it has a business capacity; it is never the
mechanism for connecting a Person Contact to that same Person's own Party
standing.

Every System or Destination Contact has exactly one accountable Party. A Person
Contact is accountable for themselves rather than carrying that relationship.
Accountability answers who owns or stands behind the non-person Contact. An
outsourced or shared-service Destination may be associated with another Party
as a route to that Party without becoming owned by or representing that Party.
Any acting for the other Party is attributed separately to a Person or System
Contact, or expressed through an applicable Party-to-Party relationship.

An Organization is never stored as a Contact. The Contacts application may
present an Organization Party as a composed card over its destinations, people,
systems, and routes without manufacturing a second identity for the
Organization.

The term **actor** no longer denotes a separately governed foundational entity.
It is the contextual role played when a Contact performs an attributable
Activity. An Activity may distinguish:

- the Contact addressed or reached;
- the Contact that actually performed the action, when known;
- the Party on whose behalf the action was performed, when established; and
- the ContactPoint through which the interaction occurred.

This preserves attribution without forcing every reachable destination to be a
performer or maintaining a parallel Actor identity.

Only Person and System Contacts may be recorded as the performer of an
Activity. A Destination Contact is never the performer. An action through such
a destination records the destination as reached and leaves the performer
unknown until a Person or System Contact is established from sufficient
evidence.

A System Contact need not have a ContactPoint. A scheduled agent, migration
worker, or unattended job remains a durable Contact for attribution and
accountability even when nobody can reach it. Without a suitable route it is
not returned as reachable by Contactability. This is the action-only case
already admitted by "may be reached, may perform, or both"; it does not require
a separate persistent Actor capability.

### ContactPoint

A **ContactPoint** is a route through which a Contact may be reached, such as an
email address, phone number, URL, postal destination, application address, or
future channel identifier.

Every deliberately accepted ContactPoint belongs to a durable Contact. That
ownership says whose route it is; it does not say that the route applies in
every business capacity of that Contact. A technical value is not normally the
Contact itself. For example:

- `080-555-0100` is the ContactPoint;
- **Acme Reception** is the Contact; and
- **Acme Ltd.** is the associated Party.

This separation preserves continuity when the number changes. A raw address or
number observed by a communication product may remain unresolved evidence
until the workspace accepts the Contact to which it belongs. A user interface
may temporarily label an unresolved observation using its technical value, but
that does not turn the value into accepted Contact identity.

A Destination removes identity ambiguity, not every routing qualifier.
`RouteUse` connects a ContactPoint to the Party association or business
capacity in which it applies, together with purpose, territory, effective
period, or comparable scope. A RouteUse may reference only an association of
the same Contact that owns the ContactPoint. An absent association denotes the
Contact's unqualified route; it must not be interpreted as applying to every
represented Party. Priya's Acme email can therefore apply to her Acme-buyer
association without becoming her route when acting for another company.

A new Contact is created for a distinct real destination or team, not for
every policy variation. Two real regional desks may be two Contacts; a
Monday-only routing rule is not a third desk.

### Handler

A **Handler** relationship connects one Contact to another Contact that reads,
operates, or responds for it. Priya or a voice agent may handle Acme Reception.
The relationship may be scoped to a route, channel, purpose, region, or
effective period.

Handling a destination does not by itself prove authorship of every
interaction, representation of the associated Party, or authority to bind that
Party.

### Party association and representation

A Contact may be associated with a Party in a stated business capacity. For a
Person or System Contact, a stronger representation fact may establish that it
acts for the Party within a defined scope. A Destination Contact may be
associated with a Party as a route, but can never represent it because a
Destination cannot act.

Association, representation, authority, and access remain distinct:

- association explains the business connection;
- representation explains for whom a Contact may act and in what capacity;
- authorization decides what action is permitted; and
- an Activity records who actually acted in the event.

The combined capability can govern the reusable association and representation
facts without making them permissions.

## Contactability

Contactability is the capability's operational answer to:

> **For this user, in this business context, which Contacts are available
> through which channels?**

**Contact** is a canonical business-interaction identity.
**AuthorizedContactProjection** is the viewer-, context-, purpose- and
channel-specific result produced by Contactability.

The answer keeps four questions distinguishable:

1. **Possible:** does a suitable ContactPoint or application route exist?
2. **Permitted:** may the user discover the Contact, see the route, and attempt
   the interaction?
3. **Preferred:** which permitted channel best reflects the Contact's, user's,
   and organization's applicable preferences?
4. **Available:** can that channel currently receive or participate in the
   interaction?

Aikyat Parties and Contacts owns this question, its composed projection, the
consumer-facing query contract, and an explanation of the answer. It does not
claim ownership of every input or become the general authorization engine.

The internal dependency direction avoids a cycle:

1. the Parties and Contacts registries publish stable references and accepted
   facts without depending on HR or Authorization;
2. HR, Identity, Control Plane, Governance, and channel products publish their
   respective facts or decisions; and
3. the Contactability module composes those inputs above the registries.

HR may depend on stable Contact or Party references without depending on the
Contactability module.

This direction is a product invariant, not merely the initial implementation
shape. Nothing on which HR depends may depend on HR. In particular, the
registry must not copy department, position, assignment, or reporting facts
onto a Contact, and a registry read must not become viewer-specific by filtering
on those facts. Viewer- and purpose-specific discovery belongs to
Contactability above the registry.

A Contactability read is itself an enforcement point because returning a
Contact or ContactPoint discloses information. It must apply applicable policy
and fail closed before returning candidates or routes. Communication products
then enforce again when an interaction is attempted. Action-time enforcement
is the final guard for the action, not the only guard against disclosure.

Policy ownership follows purpose:

- **communication-specific routing rules and directly administered choices**,
  such as relay-only delivery, channel preference, or a provider-required
  channel opt-in collected by Contacts, belong to the Contactability module;
- **purpose- or domain-specific consent**, such as marketing outreach,
  customer-relationship consent, workforce communication, or a regulated
  legal basis, remains with CRM, Marketing, HR, Governance, or the responsible
  domain and is supplied as an input; and
- **cross-cutting rules**, such as legal barriers, segregation rules, and
  department-based visibility, are evaluated by Authorization and consumed by
  Contactability.

The module composes all applicable decisions and explains the result. Owning
the contactability answer does not transfer semantic ownership of an input
consent or policy. It does not duplicate cross-cutting policy or turn registry
facts into permissions.

Contactability may understand channel types and reusable interaction
capabilities; it must not absorb a communication product's internal model. For
example, direct-chat reachability may be a Contactability interaction kind,
while Chat rooms, group channels, membership, posting, moderation, threading,
presence, and delivery remain Chat-owned. Rules reusable across communication
products belong to Contactability. Rules meaningful only inside one product
belong to that product, which further filters and enforces the result at action
time. When such a rule must affect discovery, the product or Authorization
publishes a narrow eligibility decision for Contactability to compose rather
than exporting the product's internal structures.

## User-scoped business contacts

A user may import or create a business Contact for their own use. Such a record
starts user-scoped and is not silently promoted into workspace-governed Party
or Contact data.

The capability may:

- link the user-scoped record to an existing shared Contact without
  overwriting it;
- retain user-specific labels, notes, favourites, and organization; and
- allow an explicit proposal to share or promote suitable facts into the
  workspace-governed record.

Ownership, employer access, portability, retention, and offboarding treatment
for user-scoped contacts require an explicit privacy and governance decision.
The phrase "personal business contact" describes visibility and stewardship,
not permission to import private people indiscriminately.

## Adjacent capability boundaries

| Adjacent capability | Supplies or owns |
|---|---|
| **Identity** | Principals, authentication, credentials, sessions, and workload identity. It does not become the business Contact. |
| **Control Plane** | Workspace membership, product activation, and entitlement. |
| **HR** | Employment, organization units, jobs, positions, assignments, occupancy, and reporting structure. |
| **Authorization and Governance** | Cross-cutting grants, denies, barriers, legal restrictions, and policy evaluation used by Contactability. |
| **Privacy** | Lawful-purpose, retention, erasure, and data-subject requirements. Contacts administers only the preferences and consents collected for its own communication purpose. |
| **CRM, Marketing, HR, Governance, and other purpose owners** | Purpose-specific consent, legal basis, and restrictions consumed by Contactability without transferring their ownership. |
| **Communication and collaboration products** | Messages, calls, meetings, delivery, threading, presence, channel accounts, resource state, and final action-time enforcement. |
| **Business operations and Corporate Support Functions** | Transactions, accounts, terms, workflows, professional interpretations, and domain decisions. |
| **Foundry** | Composition, discovery, proposal orchestration, and product delivery without acquiring semantic ownership. |

## What the combined capability does not become

The merge does not admit every fact mentioning a Party or Contact. Aikyat
Parties and Contacts is not:

- the owner of authentication or workspace membership;
- HR's organization or employment system;
- a general authorization or policy engine;
- a message, meeting, telephony, presence, or collaboration transport;
- a customer, supplier, accounting, payroll, tax, or other operational
  account system;
- a universal Matter, work-group, or participation model;
- a global or cross-customer directory.

## Admission test

A fact belongs in Aikyat Parties and Contacts only when all of the following
hold:

1. its primary meaning concerns a relevant Party or Contact, thin establishment
   identity, way to reach them, or who may communicate or act for whom;
2. the meaning must remain consistent across several consuming products;
3. no operational or professional domain owns its lifecycle more naturally;
4. the workspace needs a stable reference or governed current view of it; and
5. Aikyat Parties and Contacts can govern it without absorbing the consumer's
   business decision or workflow.

Reuse is necessary but not sufficient. Credit terms, payroll settings, tax
determinations, warehouse policy, communication transport, and customer
workflows may concern Parties or Contacts and be reused widely, but their
meaning and lifecycle remain domain-owned. The absence of another owner is an
attribution problem, not an admission rule.

## Private-Anchor safeguards

The private Anchor makes the simplification structurally safe only if these
invariants hold:

1. **Anchor stays private.** No API, event, report, partner integration, or
   consuming model may expose it as a third identity type. Only `PartyRef` and
   `ContactRef` cross the capability boundary.
2. **References remain typed.** Sharing the canonical value does not make Party
   and Contact interchangeable or permit a consumer to guess which facet it
   needs.
3. **Identity is accepted, not inferred into truth.** Matching evidence may
   propose a merge or shared identity, but only a governed decision establishes
   it. Email or phone equality alone is insufficient.
4. **The simplification must not become a property bag.** Party and Contact are
   simple public concepts, while kind-specific constraints, provenance, and
   effective lifecycles remain explicit. Anchor holds no business facts beyond
   the immutable identity kind needed to enforce valid facets.
5. **Overlap is Person-only.** Both typed records may attach to the same Anchor
   identity only for the same Person. Systems and Destinations remain
   Contact-only; Organizations remain Party-only.
6. **Merges are identity-wide.** Merging or redirecting a Person identity moves
   its Contact and Party records together. Independent Contact and Party merges
   must not be able to disagree.
7. **Generic user features do not manufacture Contacts.** Favourites, lists,
   notes, and comparable features may target either a typed `PartyRef` or a
   typed `ContactRef`. They must not create an "Acme Contact" merely because a
   feature was designed to reference Contacts alone.

The simplification is semantic, not physical: stakeholders learn Party and
Contact, while the private Anchor guarantees identity continuity beneath them.

## Naming if approved

The durable public name is **Aikyat Parties and Contacts**. Technical names
should remain readable rather than compressing the product name everywhere:

| Use | Name |
|---|---|
| Product or capability | `Aikyat Parties and Contacts` |
| Repository | `aikyat-parties-contacts` |
| Capability slug | `parties-contacts` |
| Package or schema namespace | `parties_contacts` |
| Short internal prefix, where one is genuinely needed | `pnc` |
| Primary user-facing application | `Aikyat Contacts` |

Public interfaces should name the specific module they serve, for example
`/api/parties/v1`, `/api/contacts/v1`, and `/api/contactability/v1`, with
corresponding event families such as `aikyat.parties.*` and
`aikyat.contacts.*`. `partiesncontacts` should not be used as a formal slug: it
is harder to scan, search, and say than `parties-contacts`.

## Architectural consequences if approved

Approval would require a deliberate successor wave rather than piecemeal
renaming:

1. rename the product authority and rewrite the Product Charter and Boundary
   Contracts around Parties, Contacts, and Contactability;
2. retain Anchor as private identity machinery, retire `AnchorRef` from public
   contracts, and make Party and Contact the only public typed identities;
3. replace the persistent Actor capability with Contact identity and use actor
   only as an Activity role;
4. make accepted ContactPoints belong to Contacts;
5. add RouteUse for capacity-specific route applicability and remodel handlers
   as Contact-to-Contact relationships, optionally scoped to a ContactPoint;
6. express reusable Contact-to-Party association and representation without
   making either an authorization grant;
7. define stable typed-reference contracts around the shared canonical value;
8. revise Principal binding so Identity Principals resolve to Contacts capable
   of attributable action;
9. add the Contactability projection and its reciprocal contracts with HR,
   Authorization, Control Plane, Privacy, and channel products; and
10. revise the logical model, public contracts, documentation, tests, generated
   artifacts, and dependent repositories only after the new architecture is
   approved.

## Alternatives not recommended

### Keep Business Core and Aikyat Contacts separate

This preserves two product boundaries but creates a durable identity seam for
people who are both Contacts and Parties, and moves ordinary representation
and route journeys across product ownership. Separate internal modules provide
the useful lifecycle separation at lower conceptual cost.

### Expose Anchor as a third public concept

Making Anchor public recreates the vocabulary and consumer burden this
proposal is intended to remove. Consumers would have to choose among Party,
Contact, and a generic identity whose business meaning is unclear. Anchor is
valuable precisely because it enforces identity internally without becoming
another public business entity.

### Delete Anchor entirely

A shared identifier convention can imitate Anchor, but it distributes the hard
guarantees across allocators, transactions, merges, and physical models. That
deletion produces no visible simplification for customers, implementers, or
most developers while weakening the identity guarantee required by a
long-lived ERP. The small private row is the safer design.

### Keep Actor as a parallel foundational entity

This preserves the current ontology but requires users and consumers to reason
about two identities for the same person or interactive system. Attribution
needs the actor role in an Activity; it does not require a parallel Actor
registry beside Contact.

### Put all Contactability outside the capability

This keeps the reference registry free of composed views but leaves the
defining Contacts question in an unnamed orchestration layer. The better
separation is an internal higher module: the registry remains independent,
while Contactability composes adjacent facts and authorization decisions.

### Treat each ContactPoint as a Contact

This appears simpler initially but gives a changing technical route the
identity that should belong to the stable business destination. It fragments
one destination across email, phone, Chat, and future channels and loses
continuity when a route changes.

## Open decisions

The proposal deliberately leaves the following for the approval and design
sequence:

- the final physical constraints implementing private Anchor and the shared
  primary keys of Party and Contact;
- the exact boundary between operational association and legally significant
  representation;
- user-scoped contact ownership, portability, retention, and offboarding;
- the channel-neutral preference vocabulary and consent-ownership matrix;
- the Contactability query and explanation contract;
- federation of published Contacts and destinations without creating an
  enumerable global directory; and
- the rollout sequence for the approved repository, package, API, and event
  names.

These are design obligations, not reasons to retain the existing product
boundary.
