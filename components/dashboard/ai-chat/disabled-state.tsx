"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";

import { ConversationEmptyState } from "@/components/ai-elements/conversation";
import { AISettingsDialog } from "@/components/dashboard/ai-chat/settings/dialog";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logos/logo";

export function DisabledState() {
  const [openAISettings, setOpenAISettings] = useState(false);

  return (
    <div className="p-4 text-center">
      <ConversationEmptyState
        icon={<Logo width={64} height={64} iconOnly className="text-muted-foreground/25" />}
        title="AeroVest AI Advisor"
        description="Share your portfolio and financial profile to get tailored insights and advice."
        className="p-0 pb-3"
      />
      <p className="text-muted-foreground mb-2 text-sm">
        Turn on AI data sharing in settings to unlock personalized answers.
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpenAISettings(true)}
      >
        <Sparkles /> Enable AI Advisor
      </Button>
      <AISettingsDialog
        open={openAISettings}
        onOpenChange={setOpenAISettings}
      />
    </div>
  );
}
