# Logical model

> **Status: Approved product logical model — 2026-10-02.**

This directory contains the approved logical model for **Aikyat Parties and Contacts** together with two presentations of that model. The presentations explain and test the model; they do not define anything.

The governing authorities are:

1. [`../architecture/ra-aikyat-business-core.md`](../architecture/ra-aikyat-business-core.md); and
2. [`../architecture/seams-aikyat-business-core.md`](../architecture/seams-aikyat-business-core.md).

The governing architecture and approved logical model are authoritative at their respective levels. The model defines durable distinctions, relationships, and invariants, but does not approve a physical schema, API, event contract, migration, or runtime design.

## Contents

| File | Current role |
|---|---|
| [`logical-model.md`](logical-model.md) | Approved product logical model |
| [`logical-model-explained.html`](logical-model-explained.html) | The approved model record by record — every logical field with its meaning and an example, four entity diagrams, the eight foundation rules, the facet table, and a map of where the pre-recharter concepts went |
| [`logical-model-by-scenario.html`](logical-model-by-scenario.html) | The approved model walked against the core-challenge sub-problems of C1–C7 and C10, one at a time, with the records each one produces |

## Changes under discussion

These are drafts. They are **not** part of the approved model, and nothing is built from them until `logical-model.md` itself is updated.

| File | What it records |
|---|---|
| [`../docs/proposals/2026-11-25-branches-are-parties.md`](../docs/proposals/2026-11-25-branches-are-parties.md) | Review of 2026-11-25: every branch we transact with is a party, another company's and our own |

## How to read it

`logical-model.md` is written to be precise rather than easy. Two presentations sit beside it for anyone who needs a way in:

- open **`logical-model-explained.html`** to answer *what is this record for, and what does it hold?*
- open **`logical-model-by-scenario.html`** to answer *how does this model handle a shared mailbox, a commission agent, or a supplier being taken over?*

**Neither is authority.** Where a presentation and `logical-model.md` disagree, the model file governs, the presentation is wrong, and the presentation is what gets fixed. The same sentence appears on the first slide of each.

The scenario walk also records what it could **not** establish: one gap, three omissions that were deferrals in the pre-recharter model, and the limits of testing Contactability before its adjacent contracts exist.

## Approval boundary

The logical model was approved after review confirmed that it:

- derives from the governing charter;
- distinguishes Party, Contact, and contextual contactability;
- identifies affected reciprocal product authorities;
- states which prior model decisions survive, change, or disappear; and
- keeps physical storage, APIs, migrations, and runtime behavior outside the logical-model decision unless separately approved.

Physical implementation shape and reciprocal contracts remain separate decisions.
