# HLD 02 — Application Architecture

## 1. Purpose

This document defines the application architecture of **AeroBrief**, including its major subsystems, runtime structure, data storage, external integrations, and deployment model.

It combines the logical architecture and container-level design into a single view, describing both the responsibilities of the system's components and how they operate together.

## 2. Architecture Overview

AeroBrief follows a **modular monolithic architecture**.

The application is organized into distinct modules for presentation, application workflows, financial memory management, graph persistence, and external integrations. These modules operate within a single deployable application rather than being distributed across independent microservices.

The architecture consists of:

1. **Presentation:** Next.js web application for user interaction.
2. **Application:** Next.js server-side application and API routes for request handling and workflow coordination.
3. **Domain:** Financial memory management, relationship modelling, and contextual retrieval.
4. **Infrastructure:** Relate graph engine, portfolio import adapter, and AI provider adapter.
5. **Persistence:** Local, durable Relate graph storage.

Relate operates as an embedded graph engine within the Node.js application process. External AI providers are accessed through the backend, while portfolio information is supplied through synthetic data or JSON imports.

The application exposes a documented interface that can support future integration with Aerovest.

## 3. High-Level Architecture

![AeroBrief High-Level Architecture](../../design/diagrams/high-level-architecture.png)

## 4. Application Structure

### 4.1 Presentation Layer

**Technology:** Next.js, React, TypeScript.

The presentation layer provides the user-facing interface.

It contains:

**Dashboard**
- Overview of financial goals and stored memories.
- Recent investment decisions.
- Summary of connected financial information.

**Memory Management**
- Create and manage financial goals.
- Record investment decisions and reasoning.
- Associate decisions with assets.
- Review and correct stored memories.

**AI Advisor**
- Submit natural-language questions.
- Display contextual answers.
- Show supporting memories and evidence.

**Graph Explorer**
- Visualize connected financial entities.
- Explore relationships between goals, decisions, and assets.
- Inspect the stored graph.

The presentation layer communicates with the application layer through the application's server-side interface.

It does not access Relate directly or expose external AI credentials to the browser.

### 4.2 Application Layer

**Technology:** Next.js App Router, TypeScript, Node.js runtime.

The application layer handles incoming requests and coordinates the relevant application workflows.

It uses Next.js Route Handlers as the HTTP interface.

Its responsibilities include:

- Request validation.
- Input normalization.
- Application workflow coordination.
- Calling the appropriate domain modules.
- Response formatting.
- Application-level error handling.

The application exposes logical operations for:

| Operation | Responsibility |
|---|---|
| Memory Management | Create, retrieve, update, and delete financial memories |
| Advisor | Process financial questions and coordinate contextual retrieval |
| Portfolio Import | Validate and process imported portfolio information |
| Graph Exploration | Retrieve graph information for inspection and visualization |

These operations are implemented as modules within the application. They are not separate deployed services.

### 4.3 Financial Memory Domain

The domain layer contains the core financial memory logic.

#### Memory Management

Responsible for creating and maintaining financial memory entities.

Supported entities include:

- Users.
- Financial goals.
- Investment decisions.
- Assets.
- Preferences.
- Portfolio snapshots.
- Supporting evidence.

It validates memory information and coordinates graph updates.

#### Relationship Management

Responsible for connecting related financial entities.

Examples:

- User has a financial goal.
- Decision is motivated by a goal.
- Decision involves an asset.
- Decision is influenced by a preference.
- Decision is supported by evidence.
- Asset appears in a portfolio snapshot.

Stable identifiers and idempotent operations are used to prevent duplicate entities and relationships.

#### Contextual Retrieval

Responsible for retrieving connected financial information using application-controlled Cypher query patterns.

Retrieval considers:

- The user's question.
- Relevant financial entities.
- Relationships between those entities.
- Supporting evidence.
- Historical decisions and context.

The retrieval module returns structured information rather than passing the complete graph to the AI provider.

#### AI Context Builder

Prepares the context required by the AI Advisor.

It combines:

- The original question.
- Relevant retrieved memories.
- Relationships between retrieved entities.
- Supporting evidence.
- Memory provenance and confirmation status.

The prepared context is passed to the AI provider adapter.

### 4.4 Infrastructure Layer

The infrastructure layer provides access to graph storage, imported data, and external AI services.

#### Relate Integration

**Technology:** `@relate/relate` for Node.js.

Relate runs as an embedded graph engine within the Node.js application process.

It provides:

- Graph entity creation and updates.
- Relationship creation and traversal.
- Cypher query execution.
- Persistent graph storage.

The domain modules interact with Relate through a dedicated graph adapter.

This keeps graph-specific operations separate from the financial memory business rules.

#### Portfolio Import Adapter

Responsible for accepting portfolio information from supported data sources.

Initial sources:

- Synthetic demo dataset.
- JSON portfolio imports.

The adapter validates and normalizes incoming information before passing it to the memory management module.

#### AI Provider Adapter

Provides an abstraction over external AI providers.

Responsibilities:

- Provider configuration.
- Credential handling.
- Request construction.
- Response normalization.
- Error handling.

The initial implementation supports configured OpenAI and Gemini providers.

Provider-specific communication remains isolated from the financial memory and retrieval logic.

## 5. Runtime and Deployment Structure

AeroBrief runs as a single application deployment.

### 5.1 Runtime Components

| Component | Runtime | Deployment |
|---|---|---|
| Web Interface | Browser | Client |
| Next.js Application | Node.js | Application process |
| Route Handlers | Node.js | Inside Next.js application |
| Domain Modules | Node.js | Inside application process |
| Relate Engine | Native library through Node.js package | Embedded in application process |
| Relate Store | Local persistent filesystem | Mounted storage |
| AI Provider | External service | Provider infrastructure |

### 5.2 Application Execution

The application runs through the Node.js runtime.

Next.js Route Handlers provide the HTTP interface, while the domain modules execute within the same application process.

Relate is initialized by the backend and remains available to the application through its graph adapter.

The initial deployment does not require a separate graph database server or independent backend microservices.

### 5.3 Deployment Model

The initial deployment consists of:

- One Next.js application.
- One Node.js application process.
- One persistent Relate data directory.
- External AI provider access through configured credentials.

The application requires a deployment environment that supports the Relate native package and durable filesystem storage.

The Relate data directory must persist across application restarts and deployments.

The deployment must not rely on temporary or ephemeral storage for financial memories.

## 6. Data Storage and Persistence

### 6.1 Graph Storage

Relate is the primary persistence layer for AeroBrief's connected financial memory model.

The graph stores:

- Financial goals.
- Investment decisions.
- Assets.
- Preferences.
- Portfolio snapshots.
- Supporting evidence.
- Relationships between financial entities.

### 6.2 Persistence Strategy

The initial implementation uses a persistent Relate directory store.

The application opens the store using the configured data path.

The directory is retained between application restarts and is included in backup and recovery procedures.

The storage path is configured through environment variables rather than being hardcoded in application modules.

### 6.3 Data Lifecycle

1. The application receives financial information.
2. The relevant domain module validates the information.
3. Entity and relationship updates are executed in Relate.
4. Changes are persisted by the graph engine.
5. Subsequent application requests retrieve the stored information.

Graph updates involving multiple related entities should use transactions where appropriate to prevent partially applied operations.

### 6.4 Data Provenance

Financial memories retain source information and confirmation status where applicable.

This allows the retrieval and AI context layers to distinguish user-confirmed information from inferred information.

## 7. External Integrations

### 7.1 AI Provider Integration

The application communicates with supported AI providers through the AI Provider Adapter.

The integration uses Bring Your Own Key (BYOK).

Provider credentials are supplied through backend-managed configuration and are never exposed to the browser or stored in graph memory.

Only the relevant question and retrieved financial context are sent to the external provider.

AI inference is not required for basic graph creation, inspection, or retrieval.

### 7.2 Portfolio Data Integration

Portfolio information enters through the Portfolio Import Adapter.

The initial implementation supports synthetic data and JSON files.

Imported information is validated and normalized before being processed by the financial memory domain.

### 7.3 Aerovest Integration

Aerovest is treated as an external application consuming AeroBrief's capabilities.

A documented application API provides the integration boundary.

The interface is intended to support:

- Submitting selected financial context.
- Creating or updating financial memories.
- Retrieving connected financial information.
- Requesting contextual AI responses.

The memory domain and graph storage remain independent of the consuming application.

The integration is a future extension and is not required for the standalone application to operate.

## 8. Core Application Workflows

### 8.1 Financial Memory Creation

1. The investor creates a financial goal or records an investment decision through the web interface.
2. The request reaches the relevant application operation.
3. The memory management module validates and processes the information.
4. The relationship management logic identifies the relevant entity associations.
5. The graph adapter executes the required operations in Relate.
6. The application returns the operation result to the user.

### 8.2 Contextual Question Answering

1. The investor submits a question through the AI Advisor.
2. The application invokes the contextual retrieval workflow.
3. The retrieval module identifies relevant entities and relationships.
4. Cypher queries retrieve connected memories from Relate.
5. The AI Context Builder prepares the question, memories, and supporting evidence.
6. The AI Provider Adapter sends the request to the configured external provider.
7. The response is normalized and returned to the application.
8. The answer is displayed with references to supporting memories.

If the AI provider is unavailable, graph retrieval and memory inspection remain available.

### 8.3 Portfolio Import

1. The investor selects a JSON file or the application loads the synthetic dataset.
2. The Portfolio Import Adapter validates the input.
3. Records are normalized into the internal data model.
4. The memory management module processes the imported information.
5. Relate stores the resulting graph entities and relationships.
6. The application reports the import result.

## 9. Architectural Principles and Constraints

### Modular Monolith

The application is deployed as one unit while maintaining clear internal module boundaries.

The memory domain, retrieval logic, and infrastructure integrations should not be coupled to presentation components.

### Embedded Graph Storage

Relate operates within the Node.js application process. The application does not require a separate graph database server for the initial deployment.

### Controlled Graph Access

Graph operations are performed through the graph adapter and approved Cypher query patterns.

User input is passed as query parameters rather than directly interpolated into Cypher statements.

### Provider Independence

AI provider communication is isolated behind an adapter.

The domain layer must not depend on provider-specific request or response formats.

### Persistent Storage

Financial memories must survive application restarts.

The application must use a durable storage location and provide a backup and recovery procedure.

### Data Integrity

Repeated imports must not create duplicate entities or relationships.

Multi-entity graph changes should use transactions where appropriate.

### Privacy and Security

- AI provider credentials remain server-side.
- Imported information is validated before graph modification.
- Financial context sent to external AI services is limited to the information needed for the request.
- Graph reads and writes must be scoped to the appropriate user or dataset.
- Synthetic data is used for the public demonstration.

### Deployment Constraints

Relate's embedded runtime uses a single-writer model for a writable store.

The initial architecture therefore assumes one application instance owning the writable graph store. Multiple application instances must not independently open the same store for writing.

A future multi-instance deployment would require a revised storage and coordination architecture.

## 10. Technology Stack

| Area | Technology | Purpose |
|---|---|---|
| Frontend | Next.js | Web application |
| UI | React | Interactive interface |
| Language | TypeScript & C++20 | Application & Core Context Engine |
| Runtime | Node.js | Server-side execution |
| API | Next.js Route Handlers | Application interface |
| Graph Engine | Relate | Connected financial memory |
| Query Language | Cypher | Graph operations and retrieval |
| AI Integration | OpenAI / Gemini | Contextual response generation |
| Portfolio Input | JSON | Data import |
| Persistence | Relate directory store | Durable graph storage |

## 11. Future Architectural Evolution

The initial architecture prioritizes a simple deployment and clearly separated internal modules.

As integration and workload requirements grow, the following areas may require further architectural evaluation:

- Centralized graph storage for multiple application instances.
- Authentication and multi-user access management.
- Cross-device memory synchronization.
- External API authentication and authorization.
- Background processing for large imports or memory extraction.
- Additional AI providers and retrieval strategies.

These capabilities are not required for the initial implementation.

## 12. Related Architecture Documents

1. HLD 01 — System Context Diagram.
2. HLD 03 — Data Flow.
3. HLD 04 — Architecture Decision Records.
