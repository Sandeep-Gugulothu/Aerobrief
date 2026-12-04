# AeroBrief — User Personas & User Stories

## 1. Stakeholders

| Stakeholder | Responsibility |
|---|---|
| Investor / End User | Creates, manages, and interacts with financial memories |
| Aerovest Product Team | Defines product functionality and user experience |
| Engineering Team | Implements the application, Relate integration, graph model, and persistence |
| AI System | Extracts financial context, retrieves connected memories, and generates contextual responses |
| External AI Provider | Processes selected context and generates responses when cloud inference is used |
| Hackathon Judges | Evaluate the project's use of Relate, technical implementation, and demonstration |

## 2. Primary Persona

### Alex — The Long-Term Investor

*Illustrative persona; not an actual interviewed user.*

**Profile**

Alex is a financially literate individual who actively manages investments and follows a long-term wealth creation strategy. Alex uses Aerovest to track portfolio performance and wants an AI advisor that understands the reasoning behind financial decisions.

### Goals

- Build wealth through consistent long-term investing.
- Track progress towards financial goals.
- Understand the reasoning behind previous investment decisions.
- Maintain an investment strategy aligned with personal preferences.
- Receive personalized insights based on financial history.

### Pain Points

- Forgets the original reasoning behind investment decisions.
- Has difficulty connecting previous financial conversations with current portfolio information.
- Needs to repeatedly provide financial context to AI assistants.
- Finds it difficult to understand how individual investments contribute to long-term goals.
- Receives AI-generated responses that may overlook important historical context.

### Needs

- A persistent memory of important financial decisions.
- Connected relationships between goals, decisions, assets, and preferences.
- Contextual answers grounded in historical financial information.
- Supporting evidence to verify AI-generated explanations.
- The ability to inspect, correct, and delete stored financial memories.

### Example Scenario

Alex invested ₹50,000 in an index fund because of a long-term wealth creation goal.

Several months later, Alex asks:

*"Why did I invest in this index fund, and is it still aligned with my financial goals?"*

Alex expects the AI advisor to retrieve the original investment decision, its motivation, the associated financial goal, and relevant portfolio history instead of providing a generic explanation about index funds.

## 3. User Stories

### A. Financial Memory Creation

| ID | User Story | Priority |
|---|---|---|
| US-01 | As an investor, I want to record my financial goals so that my AI advisor understands my objectives. | Must |
| US-02 | As an investor, I want to save investment decisions and their reasoning so that I can recall why I made them. | Must |
| US-03 | As an investor, I want to associate decisions with relevant assets so that my investment history remains organized. | Must |
| US-04 | As an investor, I want to record my investment preferences so that future insights consider my priorities. | Should |

### B. Connected Financial Context

| ID | User Story | Priority |
|---|---|---|
| US-05 | As an investor, I want my investment decisions connected to the goals that motivated them so that their underlying context is preserved. | Must |
| US-06 | As an investor, I want portfolio history connected to relevant assets so that I can understand how my investments have changed over time. | Should |
| US-07 | As an investor, I want supporting conversations and notes linked to financial decisions so that their original reasoning can be verified. | Should |
| US-08 | As an investor, I want related financial memories to be discoverable through their relationships so that the AI advisor can retrieve context beyond individual records. | Must |

### C. AI-Powered Financial Memory Retrieval

| ID | User Story | Priority |
|---|---|---|
| US-09 | As an investor, I want to ask questions about previous investment decisions so that I can understand my financial history. | Must |
| US-10 | As an investor, I want the AI advisor to retrieve relevant goals, assets, and decisions together so that its answers consider connected context. | Must |
| US-11 | As an investor, I want AI-generated answers to include supporting memories so that I can verify the information used. | Must |
| US-12 | As an investor, I want the AI advisor to identify changes between previous decisions and current preferences so that I can review potentially outdated financial assumptions. | Could |

### D. Memory Management and Control

| ID | User Story | Priority |
|---|---|---|
| US-13 | As an investor, I want to inspect my stored financial memories so that I understand what information the AI advisor remembers. | Must |
| US-14 | As an investor, I want to correct inaccurate financial memories so that future responses use reliable information. | Should |
| US-15 | As an investor, I want to delete individual memories so that I remain in control of my stored information. | Must |

## 4. Core User Journey

1. **Create a financial goal:** Alex records a long-term wealth creation goal.
2. **Record an investment decision:** Alex saves an investment of ₹50,000 in an index fund along with the reasoning.
3. **Connect financial memories:** AeroBrief creates relationships between the decision, financial goal, asset, and supporting evidence in Relate.
4. **Persist the graph:** The connected financial memories are stored for future retrieval.
5. **Ask a question:** Alex asks the AI advisor why the investment was made.
6. **Retrieve connected context:** AeroBrief uses Cypher queries to retrieve the relevant decision and its connected financial information.
7. **Generate an answer:** The AI advisor produces a contextual response using the retrieved memories.
8. **Show supporting evidence:** Alex can inspect the memories supporting the answer.
9. **Manage memories:** Alex can inspect, correct, or delete stored information.

## 5. Definition of User Value

AeroBrief should enable investors to move beyond simply tracking what they own and understand the reasoning, goals, and historical context behind their financial decisions.

The primary value is continuity of financial understanding across interactions, supported by persistent and connected memory.
