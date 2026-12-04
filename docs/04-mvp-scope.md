# AeroBrief — MVP Scope (MoSCoW)

## 1. MoSCoW Prioritization

MoSCoW prioritization is used to identify the features essential for the initial **AeroBrief** MVP and separate them from enhancements that can be implemented later.

| Priority | Features |
|---|---|
| **Must Have** | Relate integration and persistent graph storage, financial goal creation, investment decision creation, connected relationships between goals and decisions, asset associations, Cypher-based graph retrieval, AI-powered contextual answers, supporting evidence, duplicate prevention, persistent inspectable graph store |
| **Should Have** | Graph visualization, selected Supabase financial data ingestion, memory inspection and management interface, investment preference tracking |
| **Could Have** | Vector search, full-text and hybrid search, advanced financial timeline, automatic extraction of financial memories from conversations |
| **Won't Have in MVP** | Cross-device memory synchronization, local LLM deployment, complete Supabase data migration, custom graph database engine, automatic financial trading, advanced portfolio optimization |

## 2. MVP Objective

The primary objective of AeroBrief is to demonstrate how a persistent connected financial memory graph can improve the contextual understanding of an AI financial advisor.

The MVP should prove that the system can:

1. Store financial goals and investment decisions as connected graph entities.
2. Establish meaningful relationships between goals, decisions, and assets.
3. Persist financial memories using Relate.
4. Retrieve relevant connected information through Cypher queries.
5. Provide the retrieved context to an AI advisor.
6. Generate contextual answers supported by historical financial memories.
7. Preserve graph information across application restarts.

## 3. The MVP's Single Critical Workflow

```mermaid
flowchart TD
    A[User creates financial goal] --> B[User records investment decision]
    B --> C[System associates decision with goal and asset]
    C --> D[Relate stores persistent connected graph]
    D --> E[User asks AI advisor a question]
    E --> F[System retrieves relevant memories using Cypher]
    F --> G[AI generates contextual answer]
    G --> H[Display answer with supporting memories]
```

### Example Demonstration

**Initial user input:**

- **Financial goal:** Build long-term wealth over 15 years.
- **Investment decision:** Invest ₹50,000 in an index fund.
- **Reasoning:** Long-term wealth creation and diversified market exposure.

**User question:**

*"Why did I invest ₹50,000 in this index fund, and which financial goal was it intended to support?"*

**Expected system behaviour:**

- Retrieve the investment decision from Relate.
- Traverse the relationship to the associated financial goal.
- Retrieve the relevant asset and supporting evidence.
- Provide the connected information to the AI advisor.
- Generate an answer explaining the original investment motivation.
- Display the memories supporting the response.

## 4. MVP Success Criteria

The MVP will be considered successful when:

- A user can create a financial goal and an investment decision.
- The decision is connected to its relevant goal and asset in Relate.
- Repeated ingestion does not create duplicate memories.
- Cypher queries can retrieve the decision and its connected context.
- The AI advisor can answer questions using the retrieved information.
- Supporting memories are visible alongside the generated answer.
- The graph remains available after restarting the application.
- The persistent graph store can be inspected by hackathon judges.

## 5. Scope Boundaries

The MVP focuses on demonstrating connected financial memory rather than building a complete financial advisory platform.

Existing Aerovest services remain responsible for authentication, portfolio records, and financial data. Relate is used for storing and retrieving connected financial memories.

Advanced features such as cross-device synchronization, extensive portfolio ingestion, and semantic hybrid search are deferred until the core workflow is reliable.

## 6. MVP Completion Principle

**If AeroBrief can reliably remember why an investor made a decision, retrieve the financial goals and assets connected to that decision, and explain the relationship through an AI-generated answer supported by evidence, the core MVP has been successfully demonstrated.**
