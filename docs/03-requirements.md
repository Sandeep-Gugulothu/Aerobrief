# AeroBrief — Software Requirements Specification (SRS)

## 1. Introduction

**AeroBrief** is a connected financial memory layer for **Aerovest**, powered by **Relate by Neo4j**.

This document defines the functional and non-functional requirements for the AeroBrief MVP. It describes what the system must accomplish to store, connect, retrieve, and manage financial memories while enabling the AI advisor to generate context-aware responses.

## 2. Functional Requirements

### A. Financial Memory Creation and Management

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | The system shall allow users to create and store financial goal memories. | Must |
| FR-02 | The system shall allow users to record investment decisions, including their reasoning and relevant details. | Must |
| FR-03 | The system shall allow users to associate investment decisions with relevant financial goals. | Must |
| FR-04 | The system shall allow users to associate investment decisions with relevant assets. | Must |
| FR-05 | The system shall allow users to store relevant investment preferences, such as investment horizon and risk preferences. | Should |
| FR-06 | The system shall allow users to inspect, update, and delete their stored financial memories. | Must |

### B. Connected Graph Storage and Retrieval

| ID | Requirement | Priority |
|---|---|---|
| FR-07 | The system shall represent financial memories as nodes and relationships in a Relate graph. | Must |
| FR-08 | The system shall establish meaningful relationships between users, goals, decisions, assets, preferences, and supporting evidence. | Must |
| FR-09 | The system shall persist graph information using Relate so that memories remain available across application restarts. | Must |
| FR-10 | The system shall retrieve connected financial information using Cypher queries. | Must |
| FR-11 | The system shall support retrieving related memories by traversing graph relationships rather than relying only on individual records. | Must |
| FR-12 | The system shall prevent duplicate memories and relationships during repeated ingestion of the same information. | Must |
| FR-13 | The system shall maintain source information and provenance for stored financial memories. | Must |

### C. AI-Powered Contextual Retrieval

| ID | Requirement | Priority |
|---|---|---|
| FR-14 | The system shall provide relevant retrieved financial memories to the AI advisor when answering user questions. | Must |
| FR-15 | The system shall retrieve connected goals, decisions, assets, and relevant historical context based on the user's question. | Must |
| FR-16 | The system shall display supporting financial memories alongside AI-generated responses. | Must |
| FR-17 | The system shall distinguish user-confirmed information from AI-inferred or unverified information. | Must |
| FR-18 | The system shall allow the AI advisor to answer questions about previous investment decisions using stored financial context. | Must |
| FR-19 | The system should support semantic search to discover relevant memories based on natural-language queries. | Could |

### D. Integration and Visualization

| ID | Requirement | Priority |
|---|---|---|
| FR-20 | The system should import selected existing Aerovest financial information into the memory layer where relevant. | Should |
| FR-21 | The system should provide a visual representation of the financial memory graph and its relationships. | Should |
| FR-22 | The system should allow users to explore related financial memories through the interface. | Should |

## 3. Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Performance | Graph retrieval and memory operations should meet agreed latency targets on representative test data. |
| NFR-02 | Reliability | Successfully acknowledged persistent writes must survive application and process restarts. |
| NFR-03 | Security | Users must only be able to access and modify their own financial memories. |
| NFR-04 | Privacy | Only the minimum necessary financial context should be shared with external AI providers. |
| NFR-05 | Accuracy | AI-inferred information must not be presented or stored as confirmed user-provided facts without validation. |
| NFR-06 | Data Integrity | Graph relationships must remain consistent when memories are updated or deleted. |
| NFR-07 | Maintainability | Graph storage, memory ingestion, retrieval, and AI orchestration should be implemented as modular components. |
| NFR-08 | Portability | The project must provide clear setup instructions and a persistent Relate store that allows hackathon judges to reproduce the demonstration. |
| NFR-09 | Observability | Memory ingestion failures, graph query errors, and AI retrieval failures should be logged and diagnosable. |
| NFR-10 | Scalability | The architecture should allow the memory service to evolve as the number of users and stored financial memories increases. |

## 4. Priority Classification

The requirements follow the MoSCoW prioritization method.

| Priority | Meaning |
|---|---|
| Must | Essential for the MVP and hackathon demonstration |
| Should | Important features that improve the product but are not essential for the first working version |
| Could | Optional enhancements that can be implemented if time permits |
| Won't (initial MVP) | Features intentionally excluded from the current development scope |

## 5. MVP Scope

The initial MVP will focus on:

1. Creating financial goals and investment decision memories.
2. Connecting decisions with their goals and relevant assets.
3. Persisting connected financial memories using Relate.
4. Retrieving relevant connected context using Cypher.
5. Providing retrieved context to the AI advisor.
6. Displaying supporting memories with generated answers.
7. Allowing users to inspect and delete stored memories.
8. Demonstrating that the graph persists and remains queryable after restarting the application.

Features such as advanced semantic search, extensive portfolio synchronization, and advanced graph exploration can be implemented in subsequent iterations.

## 6. Performance Measurement Note

Numeric performance targets will be established after the first working prototype is available.

The initial prototype will be tested using representative financial memory datasets. Measurements will include graph query latency, memory ingestion time, and contextual retrieval response time.

Targets will be based on observed baseline performance rather than arbitrary assumptions.
