import React, { useState } from 'react';
import { ArrowRight, RefreshCw, Send, Sparkles } from 'lucide-react';
import type {
  AiBriefingResult,
  NavModule,
  OperationsWorkspacePayload,
} from '../types/nexora.ts';
import { SectionHeader, StatusLabel, SurfaceCard } from './ui/Primitives.tsx';

interface AiIntelligenceViewProps {
  workspace: OperationsWorkspacePayload;
  onNavigate: (module: NavModule) => void;
}

interface QaTurn {
  question: string;
  answer: string;
  answeredAt: string;
}

const SUGGESTED_QUESTIONS = [
  'Which SKUs are at highest stockout risk this week and what PO quantities should we place?',
  'Summarize delayed shipments and supplier reliability risks.',
  'How can we improve our Operations Health Index by 10 points?',
];

export const AiIntelligenceView: React.FC<AiIntelligenceViewProps> = ({
  workspace,
  onNavigate,
}) => {
  const [briefing, setBriefing] = useState<AiBriefingResult | null>(null);
  const [loadingBriefing, setLoadingBriefing] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [qaHistory, setQaHistory] = useState<QaTurn[]>([]);

  const handleGenerateBriefing = async () => {
    setLoadingBriefing(true);
    setBriefingError(null);
    try {
      const res = await fetch('/api/ai/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgId: workspace.organization.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate AI briefing.');
      setBriefing(data as AiBriefingResult);
    } catch (err) {
      setBriefingError(
        err instanceof Error ? err.message : 'Unable to reach AI intelligence service.'
      );
    } finally {
      setLoadingBriefing(false);
    }
  };

  const handleAsk = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgId: workspace.organization.id, question: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get AI response.');
      setQaHistory((prev) => [
        { question: trimmed, answer: data.answer, answeredAt: data.answeredAt },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'AI analyst query failed.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#14233B] dark:text-white">
            Operations AI Decision Intelligence
          </h1>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1">
            Live multi-domain risk synthesis and natural-language operational reasoning grounded in{' '}
            {workspace.organization.name} telemetry
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateBriefing}
          disabled={loadingBriefing}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#3478F6] hover:bg-[#2563EB] disabled:opacity-60 text-white transition-colors whitespace-nowrap self-start"
        >
          {loadingBriefing ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{briefing ? 'Refresh Risk Briefing' : 'Generate Executive Risk Briefing'}</span>
        </button>
      </div>

      {briefingError && (
        <div className="p-4 rounded-lg border border-[#DC4C4C]/35 bg-[#DC4C4C]/8 text-xs text-[#DC4C4C] dark:text-rose-300">
          {briefingError}
        </div>
      )}

      {/* Executive Briefing Output */}
      {briefing ? (
        <SurfaceCard className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#14233B]/10 dark:border-white/10">
            <div>
              <h2 className="text-base font-semibold text-[#14233B] dark:text-white">
                Executive Risk & Action Briefing
              </h2>
              <p className="text-[11px] text-[#14233B]/55 dark:text-slate-400 mt-0.5">
                {briefing.model} · Generated{' '}
                {new Date(briefing.generatedAt).toLocaleTimeString()}
              </p>
            </div>
            <StatusLabel
              tone={
                briefing.overallRiskLevel === 'Critical'
                  ? 'critical'
                  : briefing.overallRiskLevel === 'Elevated' ||
                    briefing.overallRiskLevel === 'Moderate'
                  ? 'warning'
                  : 'success'
              }
              label={`Risk Posture: ${briefing.overallRiskLevel}`}
            />
          </div>

          <p className="text-sm leading-relaxed text-[#14233B] dark:text-slate-200">
            {briefing.executiveSummary}
          </p>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#14233B]/75 dark:text-slate-300">
              Prioritized Decisions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {briefing.priorityActions.map((act, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-md border border-[#14233B]/10 dark:border-white/10 bg-[#F4F7FB] dark:bg-[#0B1320] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#14233B] dark:text-white">
                      {act.title}
                    </div>
                    <p className="text-xs text-[#14233B]/70 dark:text-slate-300 mt-1">
                      {act.rationale}
                    </p>
                    <p className="text-[11px] font-medium text-[#16A36A] dark:text-emerald-400 mt-1.5">
                      Expected impact: {act.impact}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(act.module)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#3478F6] hover:underline self-start"
                  >
                    <span>Open {act.module}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#14233B]/10 dark:border-white/10">
            <div>
              <h3 className="text-xs font-semibold text-[#14233B] dark:text-white mb-2">
                Primary Risk Drivers
              </h3>
              <ul className="space-y-1.5 text-xs text-[#14233B]/75 dark:text-slate-300 list-disc pl-4">
                {briefing.riskDrivers.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#14233B] dark:text-white mb-2">
                Operational Efficiency Opportunities
              </h3>
              <ul className="space-y-1.5 text-xs text-[#14233B]/75 dark:text-slate-300 list-disc pl-4">
                {briefing.efficiencyOpportunities.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </div>
          </div>
        </SurfaceCard>
      ) : (
        <SurfaceCard className="p-6">
          <p className="text-sm font-medium text-[#14233B] dark:text-white">
            Executive Risk Briefing Ready
          </p>
          <p className="text-xs text-[#14233B]/65 dark:text-slate-400 mt-1 max-w-2xl">
            Click <strong>Generate Executive Risk Briefing</strong> above to analyze live inventory
            coverage, delayed shipments, supplier reliability, workforce attendance, and open
            critical alerts for {workspace.organization.name}.
          </p>
        </SurfaceCard>
      )}

      {/* Natural Language Operational Q&A */}
      <SurfaceCard className="p-5 space-y-4">
        <SectionHeader
          title="Ask Operations Analyst"
          subtitle="Query live operational state in natural language"
        />

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => handleAsk(sq)}
              disabled={asking}
              className="px-3 py-1.5 text-xs rounded-md bg-[#F4F7FB] dark:bg-[#0B1320] border border-[#14233B]/10 dark:border-white/10 text-[#14233B]/80 dark:text-slate-300 hover:border-[#3478F6]/50 transition-colors text-left"
            >
              {sq}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about stockouts, delayed freight, supplier lead times, or workforce coverage..."
            className="flex-1 px-3.5 py-2 text-xs rounded-md bg-[#F4F7FB] dark:bg-[#0B1320] border border-[#14233B]/15 dark:border-white/15 text-[#14233B] dark:text-white focus:outline-none focus:border-[#3478F6]"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#14233B] hover:bg-[#1C3557] dark:bg-[#3478F6] dark:hover:bg-[#2563EB] disabled:opacity-50 text-white transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{asking ? 'Analyzing...' : 'Ask'}</span>
          </button>
        </form>

        {askError && (
          <div className="p-3 rounded-md border border-[#DC4C4C]/35 bg-[#DC4C4C]/8 text-xs text-[#DC4C4C] dark:text-rose-300">
            {askError}
          </div>
        )}

        {qaHistory.length > 0 && (
          <div className="space-y-3 pt-2">
            {qaHistory.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-md border border-[#14233B]/10 dark:border-white/10 bg-[#F4F7FB] dark:bg-[#0B1320] space-y-2"
              >
                <div className="text-xs font-semibold text-[#14233B] dark:text-white">
                  Q: {item.question}
                </div>
                <div className="text-xs leading-relaxed text-[#14233B]/85 dark:text-slate-200 whitespace-pre-wrap">
                  {item.answer}
                </div>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};
