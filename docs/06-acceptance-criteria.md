# AeroBrief — Acceptance Criteria

These acceptance criteria define how we verify that **AeroBrief**'s core functionalities work correctly and meet the requirements of the MVP.

Each criterion follows the **Given–When–Then** format to describe the expected system behaviour under specific conditions.

## AC-01: Create Financial Goal

- **Feature:** Financial goal creation
- **Given** that the user is using AeroBrief and is authenticated
- **When** the user submits a valid financial goal
- **Then** the system creates a `Goal` node in Relate
- **And** associates the goal with the correct user
- **And** stores the relevant goal details
- **And** the goal can be retrieved in subsequent queries.

## AC-02: Save an Investment Decision

- **Feature:** Investment decision creation
- **Given** that the user has an existing financial goal
- **When** the user records a valid investment decision
- **Then** the system creates a `Decision` node in Relate
- **And** connects it to the relevant `Goal`
- **And** connects it to the relevant `Asset`
- **And** stores the reasoning behind the decision
- **And** records the source and confirmation status of the information.

## AC-03: Persistent Storage

- **Feature:** Persistent financial memory
- **Given** that a financial memory graph has been successfully saved
- **When** the application process is closed and restarted
- **Then** the existing Relate store can be reopened
- **And** previously stored nodes remain available
- **And** existing relationships remain intact
- **And** previously saved memories can still be retrieved using Cypher queries.

## AC-04: AI Contextual Retrieval

- **Feature:** Context-aware AI response
- **Given** that a user has connected financial memories
- **When** the user asks a question about a previous investment decision
- **Then** the system retrieves the relevant `Decision` node
- **And** retrieves its connected `Goal` and `Asset`
- **And** retrieves relevant supporting evidence where available
- **And** provides the retrieved context to the AI advisor
- **And** generates a response based on the retrieved information
- **And** displays the supporting memories alongside the response.

## AC-05: User Isolation

- **Feature:** Financial memory access control
- **Given** that two different users have separate financial memories
- **When** one user requests their financial memory information
- **Then** the system retrieves only the memories belonging to that user
- **And** prevents access to another user's financial information
- **And** prevents unauthorized modification or deletion of another user's memories.

## AC-06: Duplicate Memory Prevention

- **Feature:** Idempotent memory ingestion
- **Given** that a financial memory has already been stored
- **When** the same memory is submitted again
- **Then** the system identifies the existing memory using a stable identifier or deduplication rule
- **And** avoids creating duplicate nodes or relationships
- **And** preserves the integrity of the existing graph.

## AC-07: Memory Inspection and Deletion

- **Feature:** Financial memory management
- **Given** that a user has previously stored financial memories
- **When** the user selects a memory to inspect or delete
- **Then** the system displays the relevant memory details and relationships
- **And** allows the user to confirm deletion
- **And** removes the selected memory according to the graph deletion rules
- **And** ensures that no unintended orphaned or invalid relationships remain.

## AC-08: Supporting Evidence

- **Feature:** Evidence-backed AI responses
- **Given** that a stored investment decision has supporting evidence
- **When** the AI advisor generates an answer using that decision
- **Then** the system displays the relevant supporting memory
- **And** allows the user to identify the source of the information
- **And** does not present unsupported AI inferences as confirmed financial facts.

## 2. MVP Acceptance Summary

The AeroBrief MVP will be considered functionally complete when:

- Users can create financial goals and investment decisions.
- Financial decisions are connected to their relevant goals and assets.
- Relate successfully persists the connected financial memory graph.
- Cypher queries retrieve relevant connected information.
- The AI advisor generates contextual answers using retrieved memories.
- Supporting evidence is displayed with AI-generated responses.
- Repeated ingestion does not create duplicate memories.
- Users can inspect and manage their financial memories.
- User-level access restrictions prevent unauthorized data access.
- The graph remains persistent and inspectable after application restarts.

## 3. Final Acceptance Principle

**AeroBrief is successful when an investor can ask why a previous financial decision was made, and the system can retrieve the original decision, discover its connected financial goals and assets through Relate, and generate an answer supported by the user's stored financial history.**
