# HLD 03 — Database Design and Graph Data Model

## 1. Purpose

This document defines the data model used by **AeroBrief** to store and manage connected financial memories.

It identifies the core entities, their attributes, relationships, identifiers, data constraints, and retrieval requirements.

AeroBrief uses **Relate** as its graph database. Financial information is represented through nodes and relationships rather than conventional relational tables.

The data model is designed around the relationships between financial goals, investment decisions, assets, preferences, portfolio history, and supporting evidence.

## 2. Data Model Overview

AeroBrief maintains the following primary entities:

| Entity | Description |
|---|---|
| `User` | Represents the owner of financial memories |
| `Goal` | Represents a financial objective |
| `Decision` | Records an investment decision and its reasoning |
| `Asset` | Represents a financial instrument or investment |
| `Preference` | Stores the user's investment preferences |
| `PortfolioSnapshot` | Represents portfolio information at a particular point in time |
| `Evidence` | Stores information supporting a financial decision |

These entities are connected through graph relationships that allow the application to retrieve financial context across multiple records.

## 3. Entity Definitions

### 3.1 User

Represents the owner of the financial memory graph.

| Attribute | Description |
|---|---|
| `user_id` | Unique identifier (Primary ID) |
| `name` | User's display name |
| `created_at` | Record creation timestamp |

### 3.2 Goal

Represents a financial objective defined by the user.

| Attribute | Description |
|---|---|
| `goal_id` | Unique identifier |
| `user_id` | Owner identifier |
| `title` | Goal name |
| `description` | Goal details |
| `target_amount` | Desired financial amount |
| `target_date` | Expected completion date |
| `status` | Active, completed, or paused |
| `created_at` | Creation timestamp |
| `updated_at` | Last modification timestamp |

### 3.3 Decision

Represents an investment decision and the reasoning behind it.

| Attribute | Description |
|---|---|
| `decision_id` | Unique identifier |
| `user_id` | Owner identifier |
| `description` | Investment decision summary |
| `reasoning` | Explanation of the decision |
| `amount` | Investment amount, when applicable |
| `decision_date` | Date of the decision |
| `source` | Origin of the decision information |
| `confirmation_status` | Confirmed or inferred |
| `created_at` | Record creation timestamp |
| `updated_at` | Last modification timestamp |

### 3.4 Asset

Represents an investment instrument associated with financial decisions or portfolio records.

| Attribute | Description |
|---|---|
| `asset_id` | Unique identifier |
| `symbol` | Asset ticker or identifier |
| `name` | Asset name |
| `asset_type` | Equity, mutual fund, ETF, or other supported type |
| `description` | Additional asset information |

### 3.5 Preference

Represents a user's investment preferences and financial considerations.

| Attribute | Description |
|---|---|
| `preference_id` | Unique identifier |
| `user_id` | Owner identifier |
| `category` | Preference category |
| `description` | Preference details |
| `value` | Preference value |
| `created_at` | Creation timestamp |
| `updated_at` | Last modification timestamp |

### 3.6 PortfolioSnapshot

Represents a portfolio's recorded state at a particular point in time.

| Attribute | Description |
|---|---|
| `snapshot_id` | Unique identifier |
| `user_id` | Owner identifier |
| `snapshot_date` | Date of the snapshot |
| `total_value` | Recorded portfolio value |
| `currency` | Reporting currency |
| `source` | Source of the portfolio information |
| `created_at` | Record creation timestamp |

### 3.7 Evidence

Represents information supporting an investment decision or financial memory.

| Attribute | Description |
|---|---|
| `evidence_id` | Unique identifier |
| `user_id` | Owner identifier |
| `evidence_type` | User explanation, document, imported record, or other supported source |
| `content` | Supporting information or reference |
| `source` | Origin of the evidence |
| `created_at` | Record creation timestamp |

## 4. Entity Relationships

AeroBrief uses graph relationships to represent how financial information is connected.

| Source Entity | Relationship | Target Entity | Description |
|---|---|---|---|
| `User` | `HAS_GOAL` | `Goal` | User owns a financial goal |
| `User` | `MADE_DECISION` | `Decision` | User records an investment decision |
| `User` | `HAS_PREFERENCE` | `Preference` | User maintains a preference |
| `User` | `HAS_SNAPSHOT` | `PortfolioSnapshot` | User has a portfolio snapshot |
| `User` | `HAS_EVIDENCE` | `Evidence` | User owns supporting evidence |
| `Decision` | `MOTIVATED_BY` | `Goal` | Decision contributes to a financial goal |
| `Decision` | `INVESTED_IN` | `Asset` | Decision involves an asset |
| `Decision` | `INFLUENCED_BY` | `Preference` | Decision reflects a preference |
| `Decision` | `SUPPORTED_BY` | `Evidence` | Evidence supports a decision |
| `Asset` | `OBSERVED_IN` | `PortfolioSnapshot` | Asset appears in a portfolio snapshot |
| `Decision` | `SUPERSEDES` | `Decision` | A newer decision replaces an earlier decision |

Relationships may also contain relevant properties, such as creation timestamps, source information, or association details where required.

## 5. Graph Structure

The following logical structure illustrates the connections between the main entities.

```text
User
 ├── HAS_GOAL ───────────> Goal
 ├── MADE_DECISION ──────> Decision
 │                           ├── MOTIVATED_BY ──> Goal
 │                           ├── INVESTED_IN ───> Asset
 │                           ├── INFLUENCED_BY ─> Preference
 │                           ├── SUPPORTED_BY ──> Evidence
 │                           └── SUPERSEDES ────> Decision
 │
 ├── HAS_PREFERENCE ─────> Preference
 ├── HAS_SNAPSHOT ────────> PortfolioSnapshot
 └── HAS_EVIDENCE ────────> Evidence

Asset
 └── OBSERVED_IN ────────> PortfolioSnapshot
```

This structure allows AeroBrief to retrieve related information by traversing relationships rather than relying only on isolated record lookups.

## 6. Identifiers and Data Integrity

Every graph entity must have a stable, unique identifier.

The following identifiers are proposed:

- `user_id`
- `goal_id`
- `decision_id`
- `asset_id`
- `preference_id`
- `snapshot_id`
- `evidence_id`

These identifiers serve the role of primary identifiers in the graph model.

Relationships connect entities using their graph references rather than conventional relational foreign keys.

The following integrity rules apply:

1. Every financial memory must be associated with its owning user.
2. A decision must not reference a nonexistent user, goal, or asset.
3. A relationship must connect entities of the expected types.
4. Each entity identifier must be unique within the graph.
5. Repeated imports must not create duplicate entities or relationships.
6. Deleting an entity must not leave unintended orphaned relationships.
7. Confirmed and inferred information must remain distinguishable.

## 7. Constraints and Indexing Strategy

### 7.1 Constraints

The graph model should enforce or validate:

- Unique entity identifiers.
- Required attributes for each entity type.
- Valid relationship endpoints.
- Valid entity ownership.
- Supported status and category values.
- Valid timestamps and financial amounts.
- Idempotent entity and relationship creation.

Application-level validation should be used wherever the graph engine does not provide the required constraint directly.

### 7.2 Indexing

Indexes should support the application's primary access patterns.

The initial indexing priorities are:

| Indexed Property | Purpose |
|---|---|
| `user_id` | Retrieve information belonging to a user |
| `goal_id` | Retrieve a specific financial goal |
| `decision_id` | Retrieve a specific investment decision |
| `asset_id` | Find information associated with an asset |
| `snapshot_date` | Retrieve portfolio history by date |

The actual indexes will be selected according to Relate's supported indexing capabilities and verified query plans.

## 8. Transaction and Update Strategy

Graph operations may involve multiple entities and relationships.

For example, recording an investment decision may require:

1. Creating the `Decision` node.
2. Connecting the `Decision` to its `User`.
3. Associating the relevant `Goal`.
4. Associating the relevant `Asset`.
5. Connecting supporting `Evidence`.

These operations should be executed atomically where supported, so a failure does not leave a partially created financial memory.

Updates should preserve stable identifiers and existing relationships unless the user explicitly changes them.

Repeated requests should be idempotent wherever possible.

## 9. Data Lifecycle

Financial information follows this lifecycle:

1. Information enters through user input or portfolio import.
2. The application validates and normalizes the information.
3. The relevant entities are created or updated.
4. Relationships are established according to the graph model.
5. Relate persists the resulting graph.
6. Contextual retrieval traverses the graph when required.
7. Supporting information is returned to the AI context builder.

## 10. Scope and Future Considerations

The initial data model focuses on financial goals, investment decisions, assets, preferences, portfolio snapshots, and supporting evidence.

The following capabilities may extend the model later:

- `ConversationMemory` for storing relevant conversational context.
- `MarketEvent` for recording external financial events.
- Additional asset classes and financial instruments.
- More detailed portfolio transaction history.
- Cross-device and multi-user memory synchronization.

These extensions should be introduced only when supported by concrete product requirements.

## 11. Related Architecture Documents

1. HLD 01 — System Context.
2. HLD 02 — Application Architecture.
3. HLD 03 — Database Design and Graph Data Model.
4. HLD 04 — Architecture Decision Records.

## 12. Implementation Readiness

The entity definitions, relationships, identifiers, and integrity requirements established here form the basis for the Relate graph implementation.

Before implementation, the proposed graph schema and indexing strategy must be checked against the actual Relate API and supported database capabilities.
