# AeroBrief — User Flows

## 1. Primary User Journey

The primary user journey describes how an investor creates financial memories, connects them through Relate, and retrieves contextual information through the AI advisor.

```mermaid
flowchart TD
    A[Open Aerovest] --> B[Open AeroBrief Financial Memory]
    B --> C{Existing financial memories?}

    C -- No --> D[Create Financial Goal]
    C -- Yes --> E[View Memory Dashboard]

    D --> F[Record Investment Decision]
    E --> F

    F --> G[Enter Decision Details and Reasoning]
    G --> H[Review Extracted Information]

    H --> I{Information correct?}
    I -- No --> J[Edit or Correct Information]
    J --> H
    I -- Yes --> K[Confirm Memory]

    K --> L[Create or Update Graph in Relate]
    L --> M[Connect Goal, Decision and Asset]
    M --> N[Persist Financial Memory]

    N --> O[Open AI Advisor]
    O --> P[Ask Question About Financial History]
    P --> Q[Retrieve Relevant Memories Using Cypher]
    Q --> R[Traverse Connected Goals, Decisions and Assets]
    R --> S[Provide Retrieved Context to AI]
    S --> T[Generate Contextual Answer]
    T --> U[Display Answer with Supporting Memories]

    U --> V{User wants to manage memories?}
    V -- Yes --> W[Inspect, Edit or Delete Memories]
    V -- No --> O
```

## 2. Main Application Screens (MVP)

### 1. Memory Dashboard

Provides an overview of the user's financial memory.

Key elements:
- Total stored financial memories.
- Financial goals.
- Recent investment decisions.
- Recently updated memories.
- Quick access to create a new memory.

### 2. Create / Add Memory

Allows users to record important financial information.

Key elements:
- Create a financial goal.
- Record an investment decision.
- Enter the reasoning behind the decision.
- Associate the decision with relevant goals and assets.
- Review and confirm extracted information before saving.

### 3. AI Advisor

Allows users to ask questions using their connected financial history.

Key elements:
- Natural-language question input.
- Retrieval of relevant memories using Relate and Cypher.
- Contextual AI-generated answers.
- Supporting memories and evidence.
- Access to the underlying financial context used in the response.

### 4. Graph Explorer

Provides a visual representation of the connected financial memory graph.

Key elements:
- User, goal, decision, and asset nodes.
- Relationships between financial entities.
- Ability to explore connected memories.
- Access to details of individual nodes and relationships.

### 5. Memory Management

Allows users to maintain control over their stored financial information.

Key elements:
- View stored financial memories.
- Edit incorrect information.
- Delete individual memories.
- Inspect the source and status of stored information.

## 3. Secondary User Flows

### A. Returning User

1. Open AeroBrief.
2. View existing financial memories.
3. Select a financial goal or investment decision.
4. Explore its connected information.
5. Ask the AI advisor a question.
6. Review the answer and supporting memories.

### B. Correcting an Existing Memory

1. Open Memory Management.
2. Select an existing financial memory.
3. Review its stored information.
4. Edit incorrect details.
5. Save the changes.
6. Update the corresponding graph information in Relate.

### C. Deleting a Financial Memory

1. Open Memory Management.
2. Select the memory to delete.
3. Review the deletion action.
4. Confirm deletion.
5. Remove the relevant graph information and maintain relationship integrity.

## 4. Primary User Flow Objective

The main objective is to provide a continuous experience in which users can record financial decisions, preserve their reasoning, and later retrieve that reasoning through connected graph relationships.

AeroBrief should make it possible for an investor to understand not just what they own, but why they made the decisions that shaped their financial journey.
