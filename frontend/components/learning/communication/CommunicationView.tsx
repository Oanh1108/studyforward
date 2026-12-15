"use client";

import React, { useEffect, useState } from 'react';
import { SCENARIOS, loadConversation, type Scenario } from '@/lib/communication/conversation';
import { libraryApi } from '@/lib/libraryApi';
import { currentOwner } from '@/lib/dictation/owner';
import { useSessionState } from '@/lib/sessionState';
import { useAuth } from '@/lib/authContext';
import { conversationKey } from '@/lib/communication/conversationKey';
import { ScenarioList } from './ScenarioList';
import { ConversationSession } from './ConversationSession';

const sanitizeScenario = (raw: unknown) => (raw === null || (typeof raw === 'string' && (raw.startsWith('c-') || SCENARIOS.some((s) => s.id === raw))) ? (raw as string | null) : undefined);

export function CommunicationView() {
  // Which scenario is open is kept per browser tab, so a reload does not throw the learner back to the list.
  const [activeId, setActiveId, restored] = useSessionState<string | null>('communication:scenario', null, sanitizeScenario);
  const { currentLanguage } = useAuth();
  const [unfinished, setUnfinished] = useState<Set<string>>(new Set());
  // the scenarios an admin added; null until they arrive (the built-in ones are shown at once)
  const [custom, setCustom] = useState<Scenario[] | null>(null);
  useEffect(() => {
    libraryApi.scenarios().then(setCustom).catch(() => setCustom([]));
  }, []);
  const all = [...SCENARIOS, ...(custom ?? [])];
  const active: Scenario | undefined = all.find((s) => s.id === activeId);
  const waitingForCustom = !!activeId && !active && custom === null;
  useEffect(() => {
    // an open scenario that an admin has since deleted
    if (activeId && !active && custom !== null) setActiveId(null);
  }, [activeId, active, custom, setActiveId]);

  useEffect(() => {
    if (activeId) return;
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    setUnfinished(new Set(all.filter((s) => loadConversation(window.localStorage, owner, conversationKey(currentLanguage, s.id))).map((s) => s.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, custom, currentLanguage]);

  if (!restored || waitingForCustom) return <div className="min-h-96" aria-busy="true" />;
  if (active) return <ConversationSession key={active.id} scenario={active} onExit={() => setActiveId(null)} />;
  return <ScenarioList scenarios={all} unfinished={unfinished} onOpen={(s) => setActiveId(s.id)} />;
}
