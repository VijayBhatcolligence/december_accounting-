# Branches are parties (review of 2026-11-25)

> **Status: draft, not yet in the model.** Written 2026-12-02. It records the
> direction agreed in the review of 2026-11-25. The approved model of
> 2026-10-02 (`model/logical-model.md`) still governs, and nothing here is
> built.

## The change in one line

Every branch we transact with is a party. This holds for the branches of
another company, and for our own branches.

## What was agreed

| # | Rule | Short explanation |
|---|---|---|
| 1 | Anyone we transact with is a party. | If an outlet buys from us, that outlet is the party, whether or not we know its company. |
| 2 | Each branch of another company is its own party. | When a second outlet of the same company turns up later, it becomes a second party. |
| 3 | Our own branches are parties too. | One of our branches can transact with another of our branches. |
| 4 | Branch is not a new kind of party. | Every branch is a party of kind `organization`. No kind ever has to change later. |
| 5 | A branch is linked to its company by a relationship. | One `party_relationship` row, from the branch to the company, meaning "branch of". |
| 6 | Recording the company is optional for an outside party. | The first outlet is saved as an organization. Adding its company later and linking the outlet to it is the user's choice. |
| 7 | Duplicates are warned, never blocked. | Two branches can share a GSTIN or a PAN. On create we say "this already exists with this name" and let the user continue. |
| 8 | A customer is a customer of each of our branches. | The role is held toward the branch that sells, not once toward the company. So each of our branches is an operated party. |
| 9 | A godown is a place, not a party. | A warehouse we do not transact with stays a location of the party it belongs to. |

"Branch of" is a working name. The final display name and definition of that
relationship type are catalogue wording and come from KM.

## Example

Names are made up.

**Our side.** Aikyat Biscuits Private Limited has a plant and head office in
Bengaluru and a second unit in Hosur.

| Party | Kind | Linked | Identifier | Operated party |
|---|---|---|---|---|
| Aikyat Biscuits Private Limited | organization | | PAN | yes |
| Bengaluru plant and HQ | organization | branch of the company | Karnataka GSTIN | yes |
| Hosur unit | organization | branch of the company | Tamil Nadu GSTIN | yes |

The Hosur godown is a place under the Hosur unit. It is not a party.

**Their side.** Konkan Mart Jayanagar buys from our Bengaluru unit.

1. Konkan Mart Jayanagar is saved as a party of kind organization. Its company
   is not recorded.
2. Konkan Mart Indiranagar turns up later with the same GSTIN. We warn that a
   party with this GSTIN exists, and the user adds it as a second party.
3. Jayanagar also buys from our Hosur unit. It is now a customer of Bengaluru
   and a customer of Hosur: two roles, one party.
4. If the user later records the company, both outlets are linked to it as
   "branch of". Neither outlet changes its kind.

## How this differs from the approved model

- The approved model has no branch. `business_location` is a physical presence
  of a party, and section 10 leaves "accounting branches, warehouses, plants"
  to other domains.
- `party_relationship` already exists in the approved model. What is new is one
  relationship type, and the rule that a branch is a party of its own.
- Our company becomes several operated parties, one for the company and one for
  each branch, instead of one.

## What happens next

The modelling is still being decided. It is being worked through one full
example, table by table, and then goes to the group for review.

Once it is final, the changes are made in this order:

1. `model/logical-model.md` is updated first, because the physical design
   derives from the model.
2. Then the schema changes follow as new migrations. An applied migration is
   never edited.

Until then, build against the approved model.
