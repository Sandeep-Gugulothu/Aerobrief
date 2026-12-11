"use client";

import { useState } from "react";
import { ArrowRight, BriefcaseBusiness, Goal, Landmark, Lightbulb } from "lucide-react";
import type { UIMessage } from "ai";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { ChatSuggestionsProps } from "./types";

function messageText(message: UIMessage | undefined): string {
  return message?.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ") ?? "";
}

function followUps(question: string, answer: string): string[] {
  const text = `${question} ${answer}`.toLowerCase();
  if (/goal|target|house|home|car|iphone|retire/.test(text)) {
    return [
      "Which decisions and assets are connected to this goal?",
      "What preferences did I connect to this goal?",
    ];
  }
  if (/asset|holding|gold|bitcoin|btc|etf|property|real estate|land/.test(text)) {
    return [
      "Which goals and decisions are connected to this asset?",
      "How has this asset changed over time?",
    ];
  }
  if (/decision|invest|bought|sold|buy|sell|research|evidence/.test(text)) {
    return [
      "What goal was this decision meant to support?",
      "What research and preferences were connected to it?",
    ];
  }
  return [
    "How has my portfolio changed over the last 30 days?",
    "Which decisions are connected to that change?",
  ];
}

const startingPoints = [
  {
    id: "portfolio",
    label: "My portfolio",
    detail: "Value and how it changed",
    icon: BriefcaseBusiness,
    questions: [
      "What is my latest portfolio value?",
      "How has my portfolio changed over the last 30 days?",
      "Show my asset allocation.",
    ],
  },
  {
    id: "goal",
    label: "A goal",
    detail: "What is connected to it",
    icon: Goal,
    questions: [
      "What assets and decisions are connected to my goal?",
      "Which investments support my goal?",
      "What preferences have I connected to my goal?",
    ],
  },
  {
    id: "asset",
    label: "An asset",
    detail: "Its history and connections",
    icon: Landmark,
    questions: [
      "What do I own and what is each asset worth?",
      "I’m thinking about selling Bitcoin. What goals, decisions, and recent sales should I look at?",
      "How has one of my assets changed over time?",
      "Which goals and decisions are connected to an asset?",
    ],
  },
  {
    id: "decision",
    label: "A past decision",
    detail: "Why I chose it",
    icon: Lightbulb,
    questions: [
      "Why did I make my most recent investment decision?",
      "What research supported that decision?",
      "Which preference and goal were considered?",
    ],
  },
];

export function ChatSuggestions({
  messages,
  status,
  isAIEnabled,
  showProactiveCapAlert,
  onSuggestionClick,
}: ChatSuggestionsProps) {
  const [selected, setSelected] = useState<string | null>(null);

  if (messages.length > 0) {
    const latestAssistant = [...messages].reverse().find((message) => message.role === "assistant");
    const latestUser = [...messages].reverse().find((message) => message.role === "user");
    const answer = messageText(latestAssistant);
    if (!latestAssistant || !latestUser || !answer.trim() || status !== "ready") return null;

    return (
      <div className="space-y-2 px-4 pb-3">
        <p className="text-muted-foreground text-xs">Keep exploring</p>
        <div className="flex flex-wrap gap-2">
          {followUps(messageText(latestUser), answer).map((question) => (
            <Button
              className="h-auto justify-start whitespace-normal text-left text-xs"
              disabled={!isAIEnabled || showProactiveCapAlert}
              key={question}
              onClick={() => onSuggestionClick(question)}
              variant="outline"
            >
              {question}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  const activeStartingPoint = startingPoints.find((item) => item.id === selected);

  return (
    <div className="space-y-3 px-4 pb-3">
      <div className="grid grid-cols-2 gap-2">
        {startingPoints.map(({ id, label, detail, icon: Icon }) => (
          <Button
            aria-pressed={selected === id}
            className={cn(
              "h-auto min-h-16 justify-start gap-2 whitespace-normal border px-3 py-2 text-left",
              selected === id && "border-primary bg-accent",
            )}
            disabled={!isAIEnabled || showProactiveCapAlert}
            key={id}
            onClick={() => setSelected((current) => current === id ? null : id)}
            variant="outline"
          >
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{label}</span>
              <span className="text-muted-foreground block truncate text-xs font-normal">{detail}</span>
            </span>
          </Button>
        ))}
      </div>

      {activeStartingPoint ? (
        <div className="space-y-1 rounded-md border bg-muted/30 p-2">
          <p className="text-muted-foreground px-2 pb-1 text-xs">Try asking</p>
          {activeStartingPoint.questions.map((question) => (
            <Button
              className="h-auto w-full justify-between gap-2 whitespace-normal px-2 py-2 text-left text-sm"
              disabled={!isAIEnabled || showProactiveCapAlert}
              key={question}
              onClick={() => onSuggestionClick(question)}
              variant="ghost"
            >
              <span>{question}</span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Button>
          ))}
        </div>
      ) : null}
      <div className="text-muted-foreground flex justify-center">
        <span className="text-xs">Or ask anything in your own words</span>
      </div>
    </div>
  );
}
