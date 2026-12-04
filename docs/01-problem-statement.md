# AeroBrief — Problem Statement

## 1. Project Overview

**AeroBrief** is a connected financial memory layer for **Aerovest**, an AI-powered personal finance and portfolio tracking application.

Powered by **Relate by Neo4j**, AeroBrief enables Aerovest's AI advisor to build and maintain a persistent understanding of a user's financial journey.

It organizes financial information into a connected knowledge graph, linking users' financial goals, investment decisions, assets, preferences, portfolio history, and supporting evidence. By maintaining these relationships, AeroBrief allows the AI advisor to understand not only a user's current financial position but also the context and reasoning behind previous decisions.

## 2. Problem

Financial decisions are not isolated events. They are influenced by a user's long-term goals, investment preferences, risk tolerance, previous decisions, and changing financial circumstances.

However, traditional AI financial assistants often rely on information available in the current conversation or manually supplied context. Financial information is distributed across portfolio records, transactions, conversations, and personal notes, making it difficult to maintain a complete understanding of the user's financial journey.

As a result, an AI assistant might know:

- Which assets a user currently owns.
- How much the user has invested.
- How the portfolio has changed over time.

But it may not understand:

- Why the user originally invested in a particular asset.
- Which financial goal motivated that investment.
- What preferences or circumstances influenced the decision.
- How previous decisions relate to the user's current portfolio.
- Whether an earlier financial decision is still aligned with the user's goals.

**The fundamental problem is not the absence of financial information, but the lack of meaningful connections between that information.**

## 3. Target Users

Financially literate individuals who actively track their investments, maintain short-term or long-term financial goals, and want personalized financial insights based on their financial history.

These users want an AI assistant that understands their investment journey rather than treating every interaction as a new conversation.

## 4. Why Does This Matter?

Without connected financial context:

- Users repeatedly explain their financial history to AI assistants.
- Previous investment decisions lose their original reasoning and motivation.
- Financial goals and portfolio changes remain disconnected.
- Changes in investment preferences may not be reflected in future insights.
- AI-generated responses may overlook relevant historical information and supporting evidence.

This limits an AI assistant's ability to provide consistent, personalized, and context-aware financial insights.

## 5. Proposed Solution

Build **AeroBrief**, a persistent financial memory graph powered by **Relate by Neo4j**.

AeroBrief transforms financial information into connected entities and relationships, allowing Aerovest's AI advisor to retrieve relevant context across a user's financial history.

The graph represents:

- **Users:** Owners of financial memories and information.
- **Financial Goals:** Short-term and long-term financial objectives.
- **Investment Decisions:** Investment actions, their motivations, and reasoning.
- **Assets:** Stocks, mutual funds, ETFs, and other investment instruments.
- **Preferences:** Risk tolerance, investment horizon, and financial priorities.
- **Portfolio Snapshots:** Historical records of portfolio composition and value.
- **Evidence:** Conversations, notes, and records supporting stored financial memories.

These entities are connected through meaningful relationships. For example, an investment decision can be linked to the financial goal that motivated it, the asset involved, the preferences that influenced it, and the evidence that supports the decision.

Relate provides the persistent graph storage and Cypher-based querying that enable the application to explore these relationships and retrieve relevant connected information.

When a user asks a question, AeroBrief identifies the relevant financial memories, traverses their relationships, and provides the retrieved context to the AI advisor.

### Example Scenario

Consider a user who asks:

*"Why did I invest ₹50,000 in this index fund, and how does it relate to my long-term financial goal?"*

Instead of retrieving only the current asset information, AeroBrief can discover the connected context:

1. The user has a long-term goal of building wealth over 15 years.
2. The user previously decided to invest ₹50,000 in an index fund.
3. The decision was motivated by the goal of long-term wealth creation.
4. The investment was consistent with the user's recorded investment horizon and preferences.
5. The original reasoning is supported by a saved conversation or investment note.

The AI advisor uses these connected memories to generate a contextual response and presents the supporting information behind its answer.

## 6. Expected Outcome

AeroBrief aims to make Aerovest's AI advisor more context-aware by enabling it to:

- Maintain a persistent memory of important financial decisions.
- Understand the relationships between financial goals, assets, and investment decisions.
- Retrieve relevant historical context when answering financial questions.
- Explain the reasoning behind previous investment decisions.
- Identify connections between past decisions and current portfolio information.
- Generate personalized insights supported by relevant financial memories and evidence.

The result is an AI financial assistant that understands the user's financial journey, not just their latest portfolio snapshot.

## 7. Hackathon Alignment

AeroBrief demonstrates how connected data can improve the memory and contextual understanding of AI applications.

Using Relate by Neo4j, the project represents financial information as a persistent, queryable graph rather than treating each financial record as an isolated piece of data.

Through Cypher queries and graph traversal, the AI advisor can discover meaningful relationships between a user's goals, decisions, assets, preferences, and financial history.

The project showcases how an embedded graph database can provide AI applications with structured, connected memory, enabling them to retrieve relevant information, uncover relationships, and deliver more meaningful context-aware responses.
