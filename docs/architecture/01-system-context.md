# HLD 01 — System Context Diagram

## 1. Purpose

This document defines the system boundary of AeroBrief, its primary users, external systems, and the interactions between them.

It establishes the architectural context for the subsequent high-level design, including the responsibilities of AeroBrief and the systems with which it communicates.

## 2. System Overview

**AeroBrief** is a financial memory system that maintains relationships between a user's financial goals, investment decisions, assets, preferences, portfolio history, and supporting evidence.

Unlike a conventional portfolio tracker that primarily organizes financial records, AeroBrief maintains the context surrounding those records. This enables the system to retrieve related information when responding to questions about a user's financial history.

Relate provides the graph-based storage and query capabilities used to represent and retrieve these relationships. An AI orchestration layer combines retrieved memories with user queries to generate contextual responses.

| Attribute | Description |
|---|---|
| System | AeroBrief |
| Domain | Personal Finance |
| Primary Actor | Investor |
| Graph Engine | Relate |
| Query Language | Cypher |
| AI Integration | External AI providers |
| Data Input | Synthetic dataset and JSON import |
| Integration Interface | Application API |

## 3. System Context Diagram — C4 Level 1

```mermaid
flowchart TB
    Investor["Investor<br/>Creates financial memories and asks questions"]

    subgraph AeroBrief["AeroBrief — Financial Memory System"]
        Core["Financial Memory Management<br/>and Contextual Retrieval"]
        Relate["Relate Graph Engine<br/>Connected Memory Storage and Cypher"]
        AIService["AI Orchestration Layer<br/>Context Preparation and Provider Adapter"]

        Core <--> Relate
        Core <--> AIService
    end

    AI["External AI Provider<br/>OpenAI / Gemini"]
    Portfolio["Portfolio Data Source<br/>Synthetic Dataset / JSON Import"]
    Aerovest["Aerovest Platform<br/>External Integration Client"]

    Investor -->|"Goals, decisions and queries"| Core
    Core -->|"Retrieved memories and responses"| Investor

    AIService <-->|"Contextual prompts and generated responses"| AI

    Portfolio -->|"Portfolio data import"| Core

    Aerovest <-->|"Financial context and memory API"| Core
```

## 4. Actors and External Systems

### 4.1 Investor

The investor is the primary user of AeroBrief and interacts with the system through its application interface.

The investor can:

- Create and manage financial goals.
- Record investment decisions and their reasoning.
- Associate decisions with relevant assets and goals.
- Maintain financial preferences and supporting evidence.
- Ask questions about previous financial decisions.
- Review retrieved memories and their relationships.
- Correct or delete stored memories.

### 4.2 Relate Graph Engine

Relate is the graph storage and query engine operating within AeroBrief.

It is responsible for:

- Representing financial memories as connected graph entities.
- Maintaining relationships between goals, decisions, assets, preferences, and evidence.
- Executing Cypher queries for contextual retrieval.
- Persisting graph data across application sessions.

### 4.3 Portfolio Data Source

AeroBrief accepts portfolio information from local data sources.

The initial implementation supports:

- A predefined synthetic financial dataset.
- Optional JSON portfolio imports.

The imported information can be used to create or enrich relevant financial memories and relationships.

### 4.4 External AI Provider

AeroBrief integrates with external AI providers through a provider adapter.

The interaction consists of:

1. Receiving a financial question from the investor.
2. Retrieving relevant connected memories from Relate.
3. Preparing the question and retrieved context.
4. Sending the prepared request to the configured AI provider.
5. Receiving the generated response.
6. Returning the response with references to supporting memories.

Provider credentials are supplied through a backend-managed configuration mechanism. The application is designed to support multiple providers without coupling its memory and retrieval logic to a particular AI service.

### 4.5 Aerovest Platform

Aerovest is an external application that may consume AeroBrief's capabilities through its application API.

The integration interface is intended to support:

- Submitting selected financial context.
- Creating or updating financial memories.
- Retrieving connected memories.
- Requesting contextual responses.

Aerovest is not part of AeroBrief's runtime dependencies. Its integration is handled through a defined interface, keeping the memory engine independent of the consuming application.

## 5. System Responsibilities and Boundaries

### 5.1 Responsibilities Within AeroBrief

AeroBrief owns the following capabilities:

- Financial memory creation and management.
- Relationship modelling and graph persistence.
- Goal, decision, asset, and evidence associations.
- Graph-based contextual retrieval.
- AI request orchestration.
- Supporting memory and evidence retrieval.
- Portfolio data import.
- Application API.

### 5.2 External Responsibilities

| External System | Responsibility |
|---|---|
| Investor | Supplies financial information and queries the system |
| AI Provider | Performs external AI inference |
| Portfolio Data Source | Supplies portfolio information for import |
| Aerovest | Consumes AeroBrief capabilities through an integration interface |

## 6. Architectural Constraints

The system context establishes the following constraints for the implementation:

1. **Application independence:** AeroBrief maintains its own application lifecycle and does not depend on Aerovest's private application code.
2. **Data independence:** The initial runtime uses local synthetic data and optional JSON imports without requiring an external financial database.
3. **Graph persistence:** Relate stores connected financial memories persistently.
4. **Provider abstraction:** AI provider communication is isolated behind an adapter.
5. **Credential handling:** External AI credentials are handled by the backend and are not stored in graph memory.
6. **Integration boundary:** External applications communicate through documented interfaces rather than accessing internal graph operations directly.
7. **Data provenance:** Retrieved financial information retains references to its originating memory or supporting evidence.

## 7. Related Architecture Documents

The following documents expand on the system context established here:

1. HLD 02 — High-Level Architecture.
2. HLD 03 — Container Design.
3. HLD 04 — Data Flow.
4. HLD 05 — Architecture Decision Records.