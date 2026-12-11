import { isStaticToolUIPart } from "ai";
import { Check, Copy, RefreshCcw } from "lucide-react";
import { Fragment } from "react";
import Link from "next/link";

import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  Attachment,
  AttachmentPreview,
  Attachments,
} from "@/components/ai-elements/attachments";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import {
  Source,
  Sources,
  SourcesContent,
  SourcesTrigger,
} from "@/components/ai-elements/sources";
import {
  Confirmation,
  ConfirmationAccepted,
  ConfirmationAction,
  ConfirmationActions,
  ConfirmationRejected,
  ConfirmationRequest,
  ConfirmationTitle,
} from "@/components/ai-elements/confirmation";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import { cn } from "@/lib/utils";

import { isWriteToolPartType } from "@/lib/ai/write-tools";

import type { ChatMessageProps } from "./types";
import {
  getSourceLabel,
  isMessageFilePart,
  isMessageSourcePart,
} from "./utils";
import { getToolOutputPreview } from "./tool-output-preview";

type GraphTrace = {
  engine: "cpp" | "ts-fallback";
  primaryNodeId: string;
  primaryType: "Decision" | "Asset";
  primaryLabel: string;
  connections: Array<{
    relationship: string;
    nodeId: string;
    nodeType: string;
    label: string;
    direction: "outgoing" | "incoming";
  }>;
};

function getGraphTrace(metadata: unknown): GraphTrace | null {
  if (!metadata || typeof metadata !== "object") return null;
  const trace = (metadata as { graphTrace?: unknown }).graphTrace;
  if (!trace || typeof trace !== "object") return null;
  const candidate = trace as Partial<GraphTrace>;
  if (
    typeof candidate.primaryNodeId !== "string" ||
    typeof candidate.primaryLabel !== "string" ||
    (candidate.primaryType !== "Decision" && candidate.primaryType !== "Asset") ||
    !Array.isArray(candidate.connections)
  ) return null;
  return candidate as GraphTrace;
}

export function ChatMessage({
  message,
  isLastMessage,
  status,
  isAIEnabled,
  hasPendingApproval,
  isCopied,
  onCopy,
  onRegenerate,
  onApprovalResponse,
}: ChatMessageProps) {
  const isAssistant = message.role === "assistant";
  const graphTrace = isAssistant ? getGraphTrace(message.metadata) : null;
  const isStreaming = status === "streaming";
  const fileParts = message.parts.filter(isMessageFilePart);
  const sourceParts = message.parts.filter(isMessageSourcePart);
  const reasoningParts = message.parts.filter(
    (part) => part.type === "reasoning",
  );
  const reasoningText = reasoningParts.map((part) => part.text).join("\n\n");
  const lastPart = message.parts.at(-1);
  const isReasoningStreaming =
    isLastMessage && isStreaming && lastPart?.type === "reasoning";

  return (
    <>
      {message.role === "user" && fileParts.length > 0 && (
        <Attachments variant="grid">
          {fileParts.map((attachment, attachmentIndex) => {
            const attachmentId = `${message.id}-attachment-${attachmentIndex}`;

            return (
              <Attachment
                key={attachmentId}
                data={{ ...attachment, id: attachmentId }}
              >
                <AttachmentPreview />
              </Attachment>
            );
          })}
        </Attachments>
      )}

      {isAssistant && sourceParts.length > 0 && (
        <Sources className="notranslate" translate="no">
          <SourcesTrigger count={sourceParts.length} />
          <SourcesContent>
            {sourceParts.map((part, sourceIndex) => {
              if (part.type === "source-url") {
                return (
                  <Source
                    key={`${message.id}-source-${sourceIndex}`}
                    href={part.url}
                    title={getSourceLabel(part.url, part.title)}
                  />
                );
              }

              return (
                <div
                  key={`${message.id}-source-doc-${sourceIndex}`}
                  className="flex items-center gap-2"
                >
                  <span className="block font-medium">
                    {part.title || part.filename || "Document source"}
                  </span>
                </div>
              );
            })}
          </SourcesContent>
        </Sources>
      )}

      {reasoningParts.length > 0 && (
        <Reasoning
          className="notranslate mb-0 w-full"
          isStreaming={isReasoningStreaming}
          translate="no"
        >
          <ReasoningTrigger />
          {reasoningText && (
            <ReasoningContent className="mt-2 text-xs leading-normal *:space-y-1">
              {reasoningText}
            </ReasoningContent>
          )}
        </Reasoning>
      )}

      {message.parts.map((part, index) => {
        switch (part.type) {
          case "text":
            return (
              <Fragment key={`${message.id}-${index}`}>
                <Message
                  from={message.role}
                  className={cn(
                    "notranslate max-w-[90%]",
                    isAssistant && "max-w-full",
                  )}
                  translate="no"
                >
                  <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                    {isAssistant ? (
                      <MessageResponse>{part.text}</MessageResponse>
                    ) : (
                      part.text
                    )}
                  </MessageContent>
                </Message>
                {isAssistant && !isStreaming && (
                  <>
                    <MessageActions className="-mt-3">
                      {isLastMessage && (
                        <MessageAction
                          onClick={() => onRegenerate()}
                          tooltip="Regenerate response"
                          disabled={!isAIEnabled || hasPendingApproval}
                        >
                          <RefreshCcw className="size-3.5" />
                        </MessageAction>
                      )}
                      <MessageAction
                        onClick={() => onCopy(part.text, message.id)}
                        tooltip={isCopied ? "Copied!" : "Copy"}
                      >
                        {isCopied ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </MessageAction>
                    </MessageActions>
                    {graphTrace ? (
                      <section className="ml-1 mt-1 rounded-lg border bg-muted/20 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium">Connected in Relate</p>
                            <p className="text-muted-foreground text-xs">
                              {graphTrace.primaryType} · {graphTrace.primaryLabel} · {graphTrace.engine === "cpp" ? "C++ retrieval" : "local retrieval fallback"}
                            </p>
                          </div>
                          <Link
                            className="text-primary text-xs underline underline-offset-4"
                            href={`/dashboard/relate-graph?node=${encodeURIComponent(graphTrace.primaryNodeId)}`}
                          >
                            Open in graph
                          </Link>
                        </div>
                        {graphTrace.connections.length ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                          {graphTrace.connections.map((connection) => (
                              <Link
                                className="inline-flex max-w-full items-center gap-1 rounded-md border bg-background px-2 py-1 text-xs hover:bg-accent"
                                href={`/dashboard/relate-graph?node=${encodeURIComponent(connection.nodeId)}`}
                                key={`${connection.relationship}-${connection.nodeId}`}
                                title={`${connection.direction === "incoming" ? "Incoming" : "Outgoing"} ${connection.relationship}`}
                              >
                                <span className="text-muted-foreground shrink-0">{connection.relationship}</span>
                                <span className="truncate">{connection.label}</span>
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground mt-2 text-xs">No direct goal, decision, preference, or evidence connections were recorded for this node.</p>
                        )}
                      </section>
                    ) : null}
                  </>
                )}
              </Fragment>
            );
          case "source-url":
          case "source-document":
          case "reasoning":
            return null;
          default:
            if (isStaticToolUIPart(part)) {
              const approval = "approval" in part ? part.approval : undefined;
              const toolInput = part.input as
                { summary?: unknown } | null | undefined;
              const approvalSummary =
                typeof toolInput?.summary === "string" &&
                toolInput.summary.trim()
                  ? toolInput.summary
                  : "The advisor proposes a portfolio change.";
              // The summary is model-written prose; show the executable args
              // too so the user approves what will actually run.
              const approvalDetails = Object.entries(
                (toolInput ?? {}) as Record<string, unknown>,
              ).filter(([key, value]) => key !== "summary" && value != null);

              return (
                <Fragment key={`${message.id}-part-${index}`}>
                  <Tool className="notranslate mb-0" translate="no">
                    {/* Child selectors reach into the vendored ToolHeader
                        (icon + name + badge row) so the tool name truncates
                        instead of overflowing on narrow screens. */}
                    <ToolHeader
                      type={part.type}
                      state={part.state}
                      className="[&>div]:min-w-0 [&>div>span]:truncate [&>div>svg]:shrink-0 [&>svg]:shrink-0"
                    />
                    <ToolContent>
                      <ToolInput input={part.input} />
                      <ToolOutput
                        output={getToolOutputPreview(part)}
                        errorText={part.errorText}
                      />
                    </ToolContent>
                  </Tool>
                  {isWriteToolPartType(part.type) && approval && (
                    <Confirmation
                      className="notranslate"
                      translate="no"
                      state={part.state}
                      approval={approval}
                    >
                      <ConfirmationTitle className="text-foreground font-medium">
                        {approvalSummary}
                      </ConfirmationTitle>
                      <ConfirmationRequest>
                        {approvalDetails.length > 0 && (
                          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                            {approvalDetails.map(([key, value]) => (
                              <Fragment key={key}>
                                <dt className="text-muted-foreground">{key}</dt>
                                <dd className="font-medium break-all">
                                  {String(value)}
                                </dd>
                              </Fragment>
                            ))}
                          </dl>
                        )}
                        <ConfirmationActions>
                          <ConfirmationAction
                            variant="outline"
                            onClick={() =>
                              onApprovalResponse(approval.id, false)
                            }
                          >
                            Deny
                          </ConfirmationAction>
                          <ConfirmationAction
                            onClick={() =>
                              onApprovalResponse(approval.id, true)
                            }
                          >
                            Approve
                          </ConfirmationAction>
                        </ConfirmationActions>
                      </ConfirmationRequest>
                      <ConfirmationAccepted>
                        <p className="text-muted-foreground text-xs">
                          You approved this action.
                        </p>
                      </ConfirmationAccepted>
                      <ConfirmationRejected>
                        <p className="text-muted-foreground text-xs">
                          You denied this action.
                        </p>
                      </ConfirmationRejected>
                    </Confirmation>
                  )}
                </Fragment>
              );
            }

            return null;
        }
      })}
    </>
  );
}
