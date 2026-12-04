# AeroBrief — Open Questions

These are decisions we will resolve during implementation, not reasons to stop working.

| Question | Proposed Direction |
| --- | --- |
| Which Relate runtime? | Validate Python / Node.js integration for the initial proof of concept |
| Which persistence mode? | Single-file Relate store for the initial proof of concept |
| What is the source of truth? | Supabase for existing Aerovest portfolio data |
| What does Relate store? | Connected financial memories and selected context |
| Where does AI inference run? | Existing cloud AI integration initially (with judge-provided API key) |
| How do we protect user data? | Separate per-user data access and controlled AI context |
| How are memories synchronized across devices? | Out of scope for MVP |

> [!IMPORTANT]
> We are targeting a **single-file Relate store** for the initial hackathon proof of concept because judges need to inspect persistent data. We will validate the exact runtime API and packaging before treating this as the final production architecture.
