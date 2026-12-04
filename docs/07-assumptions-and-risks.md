# AeroBrief — Assumptions & Risks

## 1. Assumptions

The following assumptions guide the initial design and implementation of **AeroBrief**.

| ID | Assumption | Validation Approach |
|---|---|---|
| AS-01 | Relate's selected runtime and APIs support the application's deployment requirements. | Build an early proof of concept covering graph creation, querying, and persistence. |
| AS-02 | Existing Aerovest financial data can be mapped into meaningful graph entities and relationships. | Inspect existing Supabase schemas and identify relevant financial records. |
| AS-03 | Users can provide sufficient information to record their financial goals and investment decisions. | Test the memory creation flow with representative user inputs. |
| AS-04 | AI can extract useful financial information from natural-language inputs. | Evaluate extraction results against manually verified examples. |
| AS-05 | Connected graph retrieval can provide relevant context for financial questions. | Test Cypher queries using representative financial memory scenarios. |
| AS-06 | The initial MVP can operate without cross-device memory synchronization. | Keep the initial persistence architecture limited to the hackathon demonstration requirements. |

## 2. Risks and Mitigation Strategies

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| RK-01 | Relate's selected runtime may not support the required deployment or integration workflow. | Medium | High | Validate the runtime, APIs, and persistence mechanism through an early proof of concept. |
| RK-02 | Existing Aerovest financial data may not map cleanly to graph entities and relationships. | Medium | Medium | Inspect existing Supabase models and define a clear data mapping before implementation. |
| RK-03 | AI may incorrectly extract investment decisions, goals, or financial preferences. | Medium | High | Require users to review and confirm extracted information before saving it as verified memory. |
| RK-04 | AI retrieval may return irrelevant or incomplete financial memories. | Medium | High | Use controlled Cypher query templates, relationship-based retrieval, and relevance testing. |
| RK-05 | Persistent financial memory may be accidentally deleted or become unavailable. | Medium | High | Implement appropriate export and restore procedures and verify persistence across restarts. |
| RK-06 | Multiple users may accidentally access or modify each other's financial memories. | Medium | High | Enforce user-level access controls and validate tenant isolation in every memory operation. |
| RK-07 | Sensitive financial information may be unnecessarily shared with external AI providers. | Medium | High | Minimize the context sent to external services and clearly disclose relevant data sharing. |
| RK-08 | The graph may contain duplicate, outdated, or inconsistent relationships. | Medium | Medium | Use stable identifiers, idempotent ingestion, and graph integrity checks. |
| RK-09 | Hackathon judges may be unable to inspect or reproduce the persistent graph. | Low | High | Include a verified persistent Relate store, setup instructions, and graph inspection steps in the repository. |
| RK-10 | The MVP may become too large due to additional features and integrations. | Medium | Medium | Follow MoSCoW prioritization and complete the critical end-to-end workflow before implementing enhancements. |

## 3. Risk Prioritization

The following risks require particular attention during development:

1. **Relate integration and persistence:** Validate the selected runtime and persistent storage before building the complete application.
2. **Memory accuracy:** Ensure that financial information extracted by AI is reviewed before becoming confirmed memory.
3. **Contextual retrieval:** Verify that graph traversal retrieves the correct goals, decisions, assets, and evidence.
4. **User isolation:** Ensure that financial memories remain accessible only to their respective owners.
5. **Hackathon reproducibility:** Make sure judges can run the project and inspect the actual persistent Relate graph.

## 4. Risk Management Principle

AeroBrief will follow an iterative development approach in which high-impact technical and product risks are validated early.

The priority is to establish a reliable Relate integration, maintain accurate financial memories, and demonstrate meaningful relationship-based retrieval before expanding the application's functionality.
