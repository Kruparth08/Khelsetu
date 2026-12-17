import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { toIdString } from '../utils/crypto.js';
import { saveUploadedDocument } from '../utils/mediaStorage.js';
import { EXPENSE_CATEGORIES } from '../validators/phase13_14_15.validator.js';

const CATEGORY_LABELS = {
  Venue: 'Venue (Ground rent, hall booking)',
  Equipment: 'Equipment (Sports gear rental)',
  StaffAndOfficials: 'Staff & Officials (Referees, judges)',
  VolunteerSupport: 'Volunteer Support (Food, travel & kits)',
  Marketing: 'Marketing (Advertising & printing)',
  Medical: 'Medical (First aid & ambulance)',
  Hospitality: 'Hospitality (Refreshments & water)',
  Awards: 'Awards (Medals, trophies & certs)',
  Technology: 'Technology (Timing, sound & software)',
  Miscellaneous: 'Miscellaneous (Other approved)',
};

const METRO_CITIES = new Set(['Mumbai', 'Delhi', 'New Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Pune', 'Kolkata']);

async function assertBudgetAccess(actorId, actorRoles = [], eventId) {
  const event = await prisma.event.findFirst({
    where: { id: BigInt(eventId), deletedAt: null },
    include: {
      category: { select: { name: true } },
      venue: { select: { city: true, name: true } },
    },
  });
  if (!event) throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  if (actorRoles.includes('Admin') || event.organizerId === BigInt(actorId)) {
    return { event };
  }
  throw new AppError('You do not have permission to manage this event budget', 403, {
    code: 'FORBIDDEN',
  });
}

function serializeExpense(exp) {
  return {
    id: toIdString(exp.id),
    eventId: toIdString(exp.eventId),
    budgetId: toIdString(exp.budgetId),
    category: exp.category,
    categoryLabel: CATEGORY_LABELS[exp.category] || exp.category,
    title: exp.title,
    vendorName: exp.vendorName,
    expenseDate: exp.expenseDate,
    quantity: exp.quantity,
    estimatedCost: Number(exp.estimatedCost || 0),
    actualCost: Number(exp.actualCost || 0),
    receiptUrl: exp.receiptUrl,
    paymentStatus: exp.paymentStatus,
    remarks: exp.remarks,
    isArchived: exp.isArchived,
    archivedAt: exp.archivedAt,
    createdAt: exp.createdAt,
    updatedAt: exp.updatedAt,
  };
}

/**
 * Deterministically recomputes active actualExpenses on EventBudget from relational EventExpense rows.
 */
async function syncEventBudgetActuals(tx, eventId) {
  const bigEventId = BigInt(eventId);
  const activeExpenses = await tx.eventExpense.findMany({
    where: { eventId: bigEventId, isArchived: false },
    orderBy: { createdAt: 'asc' },
  });
  const totalActual = activeExpenses.reduce((sum, e) => sum + Number(e.actualCost || 0), 0);
  const budget = await tx.eventBudget.upsert({
    where: { eventId: bigEventId },
    update: {
      actualExpenses: totalActual,
      expenseItemsJson: activeExpenses.map((e) => ({
        category: e.category,
        title: e.title,
        quantity: e.quantity,
        estimatedCost: Number(e.estimatedCost || 0),
        actualCost: Number(e.actualCost || 0),
      })),
    },
    create: {
      eventId: bigEventId,
      actualExpenses: totalActual,
      expenseItemsJson: activeExpenses.map((e) => ({
        category: e.category,
        title: e.title,
        quantity: e.quantity,
        estimatedCost: Number(e.estimatedCost || 0),
        actualCost: Number(e.actualCost || 0),
      })),
    },
  });
  return budget;
}

/**
 * Phase 13.4 Deterministic AI Budget Insights (interprets verified backend figures only).
 */
function buildDeterministicBudgetInsights({
  event,
  budget,
  summary,
  categoryBreakdown,
}) {
  const durationDays = Math.max(
    1,
    Math.ceil((new Date(event.endDate).getTime() - new Date(event.startDate).getTime()) / 86400000) || 1
  );
  const participantBaseline = Number(budget.expectedRegistrations || event.maxCapacity || 100);
  const sportName = event.category?.name || 'Sports Event';
  const cityName = event.venue?.city || 'Host City';

  // Rule-based reference benchmark cost per participant/day by sport & city tier
  const perAthletePerDay = /marathon|triathlon|cycling/i.test(sportName)
    ? 380
    : /cricket|football/i.test(sportName)
      ? 450
      : 320;
  const cityMultiplier = METRO_CITIES.has(cityName) ? 1.25 : 1.0;
  const benchmarkEstimatedCost = Math.round(
    participantBaseline * durationDays * perAthletePerDay * cityMultiplier + durationDays * 15000
  );

  const overAllocatedCategories = categoryBreakdown
    .filter((c) => c.actualCost > c.estimatedCost && (c.estimatedCost > 0 || c.actualCost > 0))
    .map((c) => ({
      category: c.category,
      label: c.label,
      estimatedCost: c.estimatedCost,
      actualCost: c.actualCost,
      variance: c.actualCost - c.estimatedCost,
    }));

  const targetUtilizationPct =
    summary.targetBudget > 0
      ? Number(((summary.totalActualExpenses / summary.targetBudget) * 100).toFixed(1))
      : 0;

  let riskLevel = 'Low';
  const risks = [];
  if (summary.targetBudget > 0 && summary.totalActualExpenses > summary.targetBudget) {
    riskLevel = 'High';
    risks.push(
      `Actual spend (₹${summary.totalActualExpenses.toLocaleString('en-IN')}) exceeds target budget (₹${summary.targetBudget.toLocaleString('en-IN')}).`
    );
  } else if (targetUtilizationPct >= 85) {
    riskLevel = 'Moderate';
    risks.push(`Target budget utilization is at ${targetUtilizationPct}% — monitor upcoming invoices closely.`);
  }
  if (overAllocatedCategories.length > 0) {
    if (riskLevel === 'Low') riskLevel = 'Moderate';
    risks.push(
      `${overAllocatedCategories.length} expense category line(s) exceeded planned estimates: ${overAllocatedCategories.map((o) => o.category).join(', ')}.`
    );
  }
  if (summary.projectedSurplusDeficit < 0 || summary.actualSurplusDeficit < 0) {
    risks.push(
      `Projected/actual operating balance shows a deficit (₹${Math.abs(
        summary.actualSurplusDeficit
      ).toLocaleString('en-IN')}). Increase sponsorship tiers or adjust paid ticket volume.`
    );
  }

  const recommendations = [];
  const hospitality = categoryBreakdown.find((c) => c.category === 'Hospitality');
  const marketing = categoryBreakdown.find((c) => c.category === 'Marketing');
  const equipment = categoryBreakdown.find((c) => c.category === 'Equipment');

  if (hospitality && hospitality.actualCost > 10000) {
    recommendations.push(
      'Negotiate an in-kind hydration/nutrition sponsor to offset Hospitality spend.'
    );
  }
  if (marketing && marketing.actualCost > marketing.estimatedCost) {
    recommendations.push(
      'Shift excess print marketing budget to KhelSetu homepage featuring & email announcements.'
    );
  }
  if (equipment && equipment.actualCost > 0) {
    recommendations.push(
      'Bundle multi-day sports gear rentals with venue booking to lower Equipment line cost.'
    );
  }
  if (summary.actualSponsorshipRevenue < summary.expectedSponsorshipRevenue) {
    recommendations.push(
      `Sponsorship gap of ₹${(
        summary.expectedSponsorshipRevenue - summary.actualSponsorshipRevenue
      ).toLocaleString('en-IN')} detected — assign additional partner tiers.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Current spending aligns within planned allocations. Keep uploading vendor receipts for audit readiness.'
    );
  }

  return {
    benchmarkContext: {
      sport: sportName,
      city: cityName,
      participantBaseline,
      durationDays,
      benchmarkEstimatedCost,
    },
    riskLevel,
    targetUtilizationPct,
    overAllocatedCategories,
    risks,
    costSavingSuggestions: recommendations,
    revenueSummary: `Expected income ₹${summary.totalExpectedIncome.toLocaleString('en-IN')} vs collected ₹${summary.totalActualIncome.toLocaleString('en-IN')} (net ${summary.actualSurplusDeficit >= 0 ? 'surplus' : 'deficit'} ₹${Math.abs(summary.actualSurplusDeficit).toLocaleString('en-IN')}).`,
    disclaimer:
      'Deterministic backend financial analysis generated from database budget, registration, payment, and sponsorship totals.',
  };
}

export const budgetService = {
  async getEventBudgetWorkspace(actorId, actorRoles, eventId, { includeArchived = false } = {}) {
    const { event } = await assertBudgetAccess(actorId, actorRoles, eventId);

    const [budgetRow, expenses, paymentsAgg, sponsorshipsAgg] = await Promise.all([
      prisma.eventBudget.upsert({
        where: { eventId: event.id },
        update: {},
        create: {
          eventId: event.id,
          expectedRegistrations: event.maxCapacity,
          estimatedRevenue: Number(event.registrationFee || 0) * event.maxCapacity,
        },
      }),
      prisma.eventExpense.findMany({
        where: {
          eventId: event.id,
          ...(includeArchived ? {} : { isArchived: false }),
        },
        orderBy: [{ isArchived: 'asc' }, { expenseDate: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.payment.aggregate({
        where: { eventId: event.id, status: 'Success' },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.eventSponsor.aggregate({
        where: { eventId: event.id },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    const activeExpenses = expenses.filter((e) => !e.isArchived);
    const totalEstimatedCost = activeExpenses.reduce((s, e) => s + Number(e.estimatedCost || 0), 0);
    const totalActualExpenses = activeExpenses.reduce((s, e) => s + Number(e.actualCost || 0), 0);
    const paidExpenses = activeExpenses
      .filter((e) => e.paymentStatus === 'Paid')
      .reduce((s, e) => s + Number(e.actualCost || 0), 0);
    const approvedExpenses = activeExpenses
      .filter((e) => e.paymentStatus === 'Approved')
      .reduce((s, e) => s + Number(e.actualCost || 0), 0);
    const plannedExpenses = activeExpenses
      .filter((e) => e.paymentStatus === 'Planned')
      .reduce((s, e) => s + Number(e.estimatedCost || 0), 0);

    const targetBudget = Number(budgetRow.targetBudget || 0);
    const expectedRegistrationRevenue = Number(budgetRow.estimatedRevenue || 0);
    const expectedSponsorshipRevenue = Number(budgetRow.estimatedSponsorship || 0);
    const actualRegistrationRevenue = Number(paymentsAgg._sum.amount || 0);
    const actualSponsorshipRevenue = Number(sponsorshipsAgg._sum.amount || 0);
    const totalExpectedIncome = expectedRegistrationRevenue + expectedSponsorshipRevenue;
    const totalActualIncome = actualRegistrationRevenue + actualSponsorshipRevenue;

    const categoryMap = new Map(
      EXPENSE_CATEGORIES.map((cat) => [
        cat,
        {
          category: cat,
          label: CATEGORY_LABELS[cat] || cat,
          itemCount: 0,
          estimatedCost: 0,
          actualCost: 0,
        },
      ])
    );
    for (const exp of activeExpenses) {
      const b = categoryMap.get(exp.category) || categoryMap.get('Miscellaneous');
      b.itemCount += 1;
      b.estimatedCost += Number(exp.estimatedCost || 0);
      b.actualCost += Number(exp.actualCost || 0);
    }
    const categoryBreakdown = Array.from(categoryMap.values()).map((c) => ({
      ...c,
      variance: c.actualCost - c.estimatedCost,
      overAllocated: c.actualCost > c.estimatedCost,
    }));

    const summary = {
      targetBudget,
      totalEstimatedCost,
      totalActualExpenses,
      paidExpenses,
      approvedExpenses,
      plannedExpenses,
      remainingBudget: targetBudget - totalActualExpenses,
      expectedRegistrationRevenue,
      actualRegistrationRevenue,
      expectedSponsorshipRevenue,
      actualSponsorshipRevenue,
      totalExpectedIncome,
      totalActualIncome,
      projectedSurplusDeficit: totalExpectedIncome - totalEstimatedCost,
      actualSurplusDeficit: totalActualIncome - totalActualExpenses,
      activeExpenseCount: activeExpenses.length,
    };

    const budget = {
      id: toIdString(budgetRow.id),
      eventId: toIdString(budgetRow.eventId),
      targetBudget,
      estimatedRevenue: expectedRegistrationRevenue,
      estimatedSponsorship: expectedSponsorshipRevenue,
      expectedRegistrations: budgetRow.expectedRegistrations,
      actualExpenses: totalActualExpenses,
      notes: budgetRow.notes,
      updatedAt: budgetRow.updatedAt,
    };

    const aiInsights = buildDeterministicBudgetInsights({
      event,
      budget,
      summary,
      categoryBreakdown,
    });

    return {
      event: {
        id: toIdString(event.id),
        title: event.title,
        sport: event.category?.name || null,
        city: event.venue?.city || null,
        maxCapacity: event.maxCapacity,
        registeredCount: event.registeredCount,
        registrationFee: Number(event.registrationFee || 0),
        startDate: event.startDate,
        endDate: event.endDate,
      },
      categories: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] || c })),
      budget,
      summary,
      categoryBreakdown,
      expenses: expenses.map(serializeExpense),
      aiInsights,
    };
  },

  async updateBudgetSettings(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertBudgetAccess(actorId, actorRoles, eventId);
    const saved = await prisma.eventBudget.upsert({
      where: { eventId: event.id },
      update: {
        targetBudget: payload.targetBudget,
        estimatedRevenue: payload.estimatedRevenue,
        estimatedSponsorship: payload.estimatedSponsorship,
        expectedRegistrations: payload.expectedRegistrations,
        notes: payload.notes ?? null,
      },
      create: {
        eventId: event.id,
        targetBudget: payload.targetBudget,
        estimatedRevenue: payload.estimatedRevenue,
        estimatedSponsorship: payload.estimatedSponsorship,
        expectedRegistrations: payload.expectedRegistrations,
        notes: payload.notes ?? null,
      },
    });

    await recordAuditLog({
      actorId,
      action: 'EVENT_BUDGET_UPDATED',
      entityType: 'EventBudget',
      entityId: saved.id,
      details: { eventId, targetBudget: payload.targetBudget },
      ipAddress,
    });

    return {
      id: toIdString(saved.id),
      eventId: toIdString(saved.eventId),
      targetBudget: Number(saved.targetBudget),
      estimatedRevenue: Number(saved.estimatedRevenue),
      estimatedSponsorship: Number(saved.estimatedSponsorship),
      expectedRegistrations: saved.expectedRegistrations,
      notes: saved.notes,
    };
  },

  async createExpense(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertBudgetAccess(actorId, actorRoles, eventId);

    const created = await prisma.$transaction(async (tx) => {
      const budget = await tx.eventBudget.upsert({
        where: { eventId: event.id },
        update: {},
        create: { eventId: event.id, expectedRegistrations: event.maxCapacity },
      });

      const exp = await tx.eventExpense.create({
        data: {
          eventId: event.id,
          budgetId: budget.id,
          createdById: BigInt(actorId),
          category: payload.category,
          title: payload.title,
          vendorName: payload.vendorName || null,
          expenseDate: payload.expenseDate ? new Date(payload.expenseDate) : null,
          quantity: payload.quantity,
          estimatedCost: payload.estimatedCost,
          actualCost: payload.actualCost,
          receiptUrl: payload.receiptUrl || null,
          paymentStatus: payload.paymentStatus,
          remarks: payload.remarks || null,
        },
      });

      await syncEventBudgetActuals(tx, event.id);
      return exp;
    });

    await recordAuditLog({
      actorId,
      action: 'EVENT_EXPENSE_CREATED',
      entityType: 'EventExpense',
      entityId: created.id,
      details: { eventId, category: created.category, actualCost: Number(created.actualCost) },
      ipAddress,
    });

    return serializeExpense(created);
  },

  async updateExpense(actorId, actorRoles, eventId, expenseId, payload, { ipAddress } = {}) {
    const { event } = await assertBudgetAccess(actorId, actorRoles, eventId);
    const existing = await prisma.eventExpense.findFirst({
      where: { id: BigInt(expenseId), eventId: event.id },
    });
    if (!existing) {
      throw new AppError('Expense record not found for this event', 404, {
        code: 'EXPENSE_NOT_FOUND',
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.eventExpense.update({
        where: { id: existing.id },
        data: {
          ...(payload.category !== undefined ? { category: payload.category } : {}),
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.vendorName !== undefined ? { vendorName: payload.vendorName || null } : {}),
          ...(payload.expenseDate !== undefined
            ? { expenseDate: payload.expenseDate ? new Date(payload.expenseDate) : null }
            : {}),
          ...(payload.quantity !== undefined ? { quantity: payload.quantity } : {}),
          ...(payload.estimatedCost !== undefined ? { estimatedCost: payload.estimatedCost } : {}),
          ...(payload.actualCost !== undefined ? { actualCost: payload.actualCost } : {}),
          ...(payload.receiptUrl !== undefined ? { receiptUrl: payload.receiptUrl || null } : {}),
          ...(payload.paymentStatus !== undefined ? { paymentStatus: payload.paymentStatus } : {}),
          ...(payload.remarks !== undefined ? { remarks: payload.remarks || null } : {}),
          ...(payload.isArchived !== undefined
            ? {
                isArchived: payload.isArchived,
                archivedAt: payload.isArchived ? new Date() : null,
              }
            : {}),
        },
      });
      await syncEventBudgetActuals(tx, event.id);
      return row;
    });

    await recordAuditLog({
      actorId,
      action: payload.isArchived ? 'EVENT_EXPENSE_ARCHIVED' : 'EVENT_EXPENSE_UPDATED',
      entityType: 'EventExpense',
      entityId: updated.id,
      details: { eventId, ...payload },
      ipAddress,
    });

    return serializeExpense(updated);
  },

  async uploadExpenseReceipt(actorId, actorRoles, eventId, expenseId, file, { ipAddress } = {}) {
    const { event } = await assertBudgetAccess(actorId, actorRoles, eventId);
    const existing = await prisma.eventExpense.findFirst({
      where: { id: BigInt(expenseId), eventId: event.id },
    });
    if (!existing) {
      throw new AppError('Expense record not found for this event', 404, {
        code: 'EXPENSE_NOT_FOUND',
      });
    }

    const uploaded = await saveUploadedDocument(file, {
      folder: 'receipts',
      prefix: `receipt_${eventId}_${expenseId}`,
    });

    const updated = await prisma.eventExpense.update({
      where: { id: existing.id },
      data: { receiptUrl: uploaded.url },
    });

    await recordAuditLog({
      actorId,
      action: 'EXPENSE_RECEIPT_UPLOADED',
      entityType: 'EventExpense',
      entityId: updated.id,
      details: { eventId, receiptUrl: uploaded.url },
      ipAddress,
    });

    return serializeExpense(updated);
  },
};
