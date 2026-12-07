"use client";

import React, { useEffect, useState } from 'react';
import { SCENARIOS, loadConversation, type Scenario } from '@/lib/communication/conversation';
import { currentOwner } from '@/lib/dictation/owner';
import { useSessionState } from '@/lib/sessionState';
import { ScenarioList } from './ScenarioList';
import { ConversationSession } from './ConversationSession';

const sanitizeScenario = (raw: unknown) => (raw === null || SCENARIOS.some((s) => s.id === raw) ? (raw as string | null) : undefined);

export function CommunicationView() {
  // Which scenario is open is kept per browser tab, so a reload does not throw the learner back to the list.
  const [activeId, setActiveId, restored] = useSessionState<string | null>('communication:scenario', null, sanitizeScenario);
  const [unfinished, setUnfinished] = useState<Set<string>>(new Set());
  const active: Scenario | undefined = SCENARIOS.find((s) => s.id === activeId);

  useEffect(() => {
    if (activeId) return;
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    setUnfinished(new Set(SCENARIOS.filter((s) => loadConversation(window.localStorage, owner, s.id)).map((s) => s.id)));
  }, [activeId]);

  if (!restored) return <div className="min-h-96" aria-busy="true" />;
  if (active) return <ConversationSession key={active.id} scenario={active} onExit={() => setActiveId(null)} />;
  return <ScenarioList unfinished={unfinished} onOpen={(s) => setActiveId(s.id)} />;
}
