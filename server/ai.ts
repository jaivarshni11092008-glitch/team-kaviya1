import { GoogleGenAI } from '@google/genai';
import type { AiBriefingResult, OperationsWorkspacePayload } from '../src/types/nexora.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildCompactContext(workspace: OperationsWorkspacePayload): string {
  return JSON.stringify({
    organization: workspace.organization.name,
    industry: workspace.organization.industry,
    healthIndex: {
      overallScore: workspace.healthIndex.overallScore,
      status: workspace.healthIndex.statusLabel,
      components: workspace.healthIndex.components,
    },
    kpis: workspace.kpis.map((k) => ({ label: k.label, value: k.value, note: k.comparisonText })),
    lowStockOrUrgentReplenishment: workspace.replenishment
      .filter((r) => r.urgency !== 'healthy')
      .map((r) => ({
        sku: r.sku,
        name: r.productName,
        availableStock: r.availableStock,
        reorderThreshold: r.reorderThreshold,
        avgDailyConsumption: r.avgDailyConsumption,
        estimatedCoverageDays: r.estimatedCoverageDays,
        recommendedOrderQty: r.recommendedOrderQty,
        supplier: r.supplierName,
      })),
    delayedOrders: workspace.orders
      .filter((o) => o.shipmentStatus === 'delayed' || o.status === 'pending')
      .map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.customerName,
        status: o.status,
        shipmentStatus: o.shipmentStatus,
        promisedDate: o.promisedDate,
        totalAmount: o.totalAmount,
      })),
    suppliersAtRisk: workspace.suppliers
      .filter((s) => s.delayedDeliveriesCount > 0 || s.onTimeRatePct < 90)
      .map((s) => ({
        name: s.name,
        onTimeRatePct: s.onTimeRatePct,
        delayedDeliveriesCount: s.delayedDeliveriesCount,
        leadTimeDays: s.leadTimeDays,
      })),
    openAlerts: workspace.alerts
      .filter((a) => a.status !== 'resolved')
      .map((a) => ({
        title: a.title,
        severity: a.severity,
        category: a.category,
        status: a.status,
      })),
    workforceAttendance: {
      total: workspace.employees.length,
      late: workspace.employees.filter((e) => e.todayCheckInStatus === 'late').length,
      absent: workspace.employees.filter((e) => e.todayCheckInStatus === 'absent').length,
    },
  });
}

export async function generateOperationalBriefing(
  workspace: OperationsWorkspacePayload
): Promise<AiBriefingResult> {
  const ai = getAiClient();
  const contextJson = buildCompactContext(workspace);

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction:
      'You are NEXORA Operations Intelligence Analyst. Analyze the provided real-time operational telemetry for an industrial enterprise. Ground every finding strictly in the provided numbers and records—never fabricate metrics or dates. Be concise, executive, and action-oriented.',
    input: `Analyze the following live workspace snapshot and return a structured executive risk and decision briefing:\n\n${contextJson}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          executiveSummary: {
            type: 'string',
            description: '2-3 sentence executive synthesis of current plant/logistics posture.',
          },
          overallRiskLevel: {
            type: 'string',
            enum: ['Low', 'Moderate', 'Elevated', 'Critical'],
          },
          priorityActions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                module: {
                  type: 'string',
                  enum: ['inventory', 'workforce', 'orders', 'suppliers', 'customers', 'alerts'],
                },
                impact: { type: 'string' },
                rationale: { type: 'string' },
              },
              required: ['title', 'module', 'impact', 'rationale'],
            },
          },
          riskDrivers: {
            type: 'array',
            items: { type: 'string' },
          },
          efficiencyOpportunities: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'executiveSummary',
          'overallRiskLevel',
          'priorityActions',
          'riskDrivers',
          'efficiencyOpportunities',
        ],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI model returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as Omit<AiBriefingResult, 'generatedAt' | 'model'>;
  return {
    generatedAt: new Date().toISOString(),
    model: 'Gemini 4 Hydrogen',
    ...parsed,
  };
}

export async function askOperationalAnalyst(
  workspace: OperationsWorkspacePayload,
  question: string
): Promise<{ answer: string; answeredAt: string }> {
  const ai = getAiClient();
  const contextJson = buildCompactContext(workspace);

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction:
      'You are NEXORA Operations Intelligence Analyst. Answer the operations leader question using ONLY the provided live organization telemetry. Cite exact SKUs, order numbers, suppliers, and numbers when relevant. Keep answers structured, crisp, and actionable.',
    input: `Live Operational Context:\n${contextJson}\n\nUser Question: ${question}`,
    store: false,
  });

  const answer = interaction.output_text?.trim();
  if (!answer) {
    throw new Error('The AI model did not produce an answer.');
  }
  return {
    answer,
    answeredAt: new Date().toISOString(),
  };
}
