import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { CookieClient } from './helpers.mjs';

export async function runPhase16Tests() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const ts = Date.now();
  const cleanup = { eventIds: [], albumIds: [], userIds: [] };
  const checks = [];
  const ok = (name, detail = '') => checks.push({ name, detail });

  try {
    const admin = new CookieClient(baseUrl);
    const organizerA = new CookieClient(baseUrl);
    const organizerB = new CookieClient(baseUrl);
    const participant = new CookieClient(baseUrl);
    const visitor = new CookieClient(baseUrl);

    const [orgRole, seedOrg] = await Promise.all([
      prisma.role.findUnique({ where: { name: 'Organizer' } }),
      prisma.user.findUnique({
        where: { email: 'organizer@khelsetu.in' },
        select: { passwordHash: true },
      }),
    ]);

    const orgB = await prisma.user.create({
      data: {
        firstName: 'AI',
        lastName: 'OrgB',
        email: `ai.orgb.${ts}@khelsetu.in`,
        passwordHash: seedOrg.passwordHash,
        isVerified: true,
        emailVerifiedAt: new Date(),
        status: 'Active',
        userRoles: { create: [{ roleId: orgRole.id }] },
        organizerProfile: {
          create: { organizationName: `AI Club ${ts}`, isApproved: true },
        },
      },
    });
    cleanup.userIds.push(orgB.id);

    for (const [client, email] of [
      [admin, 'admin@khelsetu.in'],
      [organizerA, 'organizer@khelsetu.in'],
      [organizerB, orgB.email],
      [participant, 'participant@khelsetu.in'],
    ]) {
      assert.equal(
        (await client.req('/api/auth/login', {
          method: 'POST',
          body: { email, password: 'KhelSetu@123' },
        })).status,
        200
      );
    }

    const wiz = await organizerA.req('/api/organizer/wizard-ref');
    assert.equal(wiz.status, 200);
    const footballCat =
      wiz.json.data.categories.find((c) => /football/i.test(c.name)) ||
      wiz.json.data.categories[0];
    const venueId = Number(wiz.json.data.venues[0].id);

    const now = Date.now();
    // Create an approved/published upcoming event starting in 3 days with low fill, overrun budget, no checklist -> triggers Risk Alerts
    const evRes = await organizerA.req('/api/organizer/events', {
      method: 'POST',
      body: {
        title: `AI Intelligence Open ${ts}`,
        categoryId: Number(footballCat.id),
        venueId,
        shortSummary: 'Event for AI planner, risk alerts & report summary',
        description: 'Comprehensive Phase 16 verification event.',
        participationType: 'Team',
        teamSize: 7,
        rules: 'Standard rules.',
        cancellationPolicy: 'Full refund 3 days before kickoff.',
        startDate: new Date(now + 3 * 86400_000).toISOString(),
        endDate: new Date(now + 4 * 86400_000).toISOString(),
        regOpenDate: new Date(now - 86400_000).toISOString(),
        regCloseDate: new Date(now + 2 * 86400_000).toISOString(),
        isFree: false,
        registrationFee: 500,
        maxCapacity: 80,
      },
    });
    assert.equal(evRes.status, 201);
    const eventId = evRes.json.data.event.id;
    cleanup.eventIds.push(BigInt(eventId));

    await prisma.event.update({
      where: { id: BigInt(eventId) },
      data: {
        approvalStatus: 'Approved',
        publicationStatus: 'Published',
        executionStatus: 'Upcoming',
        publishedAt: new Date(),
      },
    });

    // Overrun budget on owned event
    await organizerA.req(`/api/organizer/events/${eventId}/budget`, {
      method: 'PUT',
      body: { targetBudget: 10000, estimatedRevenue: 20000, expectedRegistrations: 80 },
    });
    await organizerA.req(`/api/organizer/events/${eventId}/budget/expenses`, {
      method: 'POST',
      body: {
        category: 'Venue',
        title: 'Ground Lighting Deposit',
        quantity: 1,
        estimatedCost: 8000,
        actualCost: 14000,
        paymentStatus: 'Paid',
      },
    });

    // 1. AI Event Planner Preview + Apply to EventChecklistItem + Ownership Guard
    assert.equal(
      (
        await participant.req('/api/ai/event-planner/preview', {
          method: 'POST',
          body: { sport: 'Football', participantCount: 120, durationDays: 2, city: 'Ahmedabad', budgetAmount: 60000, eventType: 'Team' },
        })
      ).status,
      403
    );

    const planRes = await organizerA.req('/api/ai/event-planner/preview', {
      method: 'POST',
      body: {
        eventId,
        sport: footballCat.name,
        participantCount: 80,
        durationDays: 2,
        city: 'Ahmedabad',
        budgetAmount: 50000,
        eventType: 'Team',
      },
    });
    assert.equal(planRes.status, 200);
    assert.ok(planRes.json.data.checklistDraft.length >= 6);
    assert.ok(planRes.json.data.suggestedBudgetSplit.length === 10);

    // Cross-organizer checklist apply blocked
    assert.equal(
      (
        await organizerB.req(`/api/ai/events/${eventId}/planner/apply`, {
          method: 'POST',
          body: { items: planRes.json.data.checklistDraft.slice(0, 2) },
        })
      ).status,
      403
    );

    const applyRes1 = await organizerA.req(`/api/ai/events/${eventId}/planner/apply`, {
      method: 'POST',
      body: { items: planRes.json.data.checklistDraft.slice(0, 3) },
    });
    assert.equal(applyRes1.status, 200);
    assert.equal(applyRes1.json.data.addedCount, 3);

    // Duplicate checklist protection
    const applyRes2 = await organizerA.req(`/api/ai/events/${eventId}/planner/apply`, {
      method: 'POST',
      body: { items: planRes.json.data.checklistDraft.slice(0, 3) },
    });
    assert.equal(applyRes2.status, 200);
    assert.equal(applyRes2.json.data.addedCount, 0);
    assert.equal(applyRes2.json.data.skippedDuplicates, 3);
    ok('ai_event_planner_and_checklist_apply');

    // 2. AI Budget Assistant
    const budgetAsst = await organizerA.req(`/api/ai/events/${eventId}/budget-assistant`);
    assert.equal(budgetAsst.status, 200);
    assert.equal(budgetAsst.json.data.aiInsights.riskLevel, 'High');
    assert.equal(
      (await organizerB.req(`/api/ai/events/${eventId}/budget-assistant`)).status,
      403
    );
    ok('ai_budget_assistant');

    // 3. Risk Alerts (verifies rule triggers + cross-organizer isolation)
    const riskOrgA = await organizerA.req(`/api/ai/risk-alerts?eventId=${eventId}`);
    assert.equal(riskOrgA.status, 200);
    const categories = new Set(riskOrgA.json.data.alerts.map((a) => a.category));
    assert.ok(categories.has('Registrations'));
    assert.ok(categories.has('Budget'));
    assert.ok(categories.has('Staffing'));
    assert.ok(categories.has('Operations'));

    assert.equal((await organizerB.req(`/api/ai/risk-alerts?eventId=${eventId}`)).status, 403);
    ok('risk_alerts_and_ownership');

    // 4. Event Recommendations (rule-based with transparent matchReasons)
    const recPart = await participant.req('/api/ai/recommendations?limit=5');
    assert.equal(recPart.status, 200);
    assert.equal(recPart.json.data.mode, 'personalized_rules');
    assert.ok(recPart.json.data.recommendations.length >= 1);
    assert.ok(Array.isArray(recPart.json.data.recommendations[0].matchReasons));

    const recVisitor = await visitor.req('/api/ai/recommendations?limit=5');
    assert.equal(recVisitor.status, 200);
    assert.equal(recVisitor.json.data.mode, 'public_discovery_rules');
    ok('rule_based_recommendations');

    // 5. AI Report Summary
    const repRes = await organizerA.req('/api/ai/report-summary', {
      method: 'POST',
      body: { eventId },
    });
    assert.equal(repRes.status, 200);
    assert.ok(repRes.json.data.generatedAt);
    assert.ok(repRes.json.data.narrative.includes('analyzed event'));
    assert.equal(
      (await organizerB.req('/api/ai/report-summary', { method: 'POST', body: { eventId } })).status,
      403
    );
    ok('ai_report_generator');

    // 6. Context Assistant RBAC boundary checks
    const draftRes = await organizerA.req('/api/organizer/events', {
      method: 'POST',
      body: {
        title: `Secret Organizer Draft ${ts}`,
        categoryId: Number(footballCat.id),
        venueId,
        shortSummary: 'Private draft summary',
        description: 'Confidential draft event.',
        startDate: new Date(now + 25 * 86400_000).toISOString(),
        endDate: new Date(now + 26 * 86400_000).toISOString(),
        regOpenDate: new Date(now).toISOString(),
        regCloseDate: new Date(now + 10 * 86400_000).toISOString(),
        isFree: true,
        maxCapacity: 40,
      },
    });
    assert.equal(draftRes.status, 201);
    const draftId = draftRes.json.data.event.id;
    cleanup.eventIds.push(BigInt(draftId));

    // Visitor and Participant MUST NOT query Organizer's Draft via eventId
    assert.equal(
      (await visitor.req('/api/ai/assistant', { method: 'POST', body: { question: 'Show event details', eventId: draftId } })).status,
      403
    );
    assert.equal(
      (await organizerB.req('/api/ai/assistant', { method: 'POST', body: { question: 'Show event details', eventId: draftId } })).status,
      403
    );

    const adminAsst = await admin.req('/api/ai/assistant', {
      method: 'POST',
      body: { question: 'Show pending approval and platform metrics' },
    });
    assert.equal(adminAsst.status, 200);
    assert.equal(adminAsst.json.data.scope, 'Admin Permission Scope');

    const visAsst = await visitor.req('/api/ai/assistant', {
      method: 'POST',
      body: { question: 'Show pending approval and platform metrics' },
    });
    assert.equal(visAsst.status, 200);
    assert.equal(visAsst.json.data.scope, 'Visitor Permission Scope');
    assert.ok(!visAsst.json.data.answer.includes('pending refund'));
    ok('context_assistant_rbac_isolation');

    // 7. Consent-gated Photo Finder
    const album = await prisma.galleryAlbum.create({
      data: {
        eventId: BigInt(eventId),
        title: `Consent Album ${ts}`,
        slug: `consent-album-${ts}`,
        isPublished: true,
      },
    });
    cleanup.albumIds.push(album.id);

    await prisma.galleryMedia.createMany({
      data: [
        {
          albumId: album.id,
          eventId: BigInt(eventId),
          title: `ConsentedPhoto${ts}`,
          imageUrl: '/media/football.svg',
          tags: [`tag_${ts}`],
          isPublished: true,
          isArchived: false,
          participantConsentConfirmed: true,
        },
        {
          albumId: album.id,
          eventId: BigInt(eventId),
          title: `UnconsentedPhoto${ts}`,
          imageUrl: '/media/football.svg',
          tags: [`tag_${ts}`],
          isPublished: true,
          isArchived: false,
          participantConsentConfirmed: false,
        },
      ],
    });

    const photoRes = await visitor.req(`/api/ai/photo-finder?tag=tag_${ts}`);
    assert.equal(photoRes.status, 200);
    assert.equal(photoRes.json.data.consentEnforced, true);
    assert.equal(photoRes.json.data.total, 1);
    assert.equal(photoRes.json.data.media[0].title, `ConsentedPhoto${ts}`);
    ok('consent_gated_photo_finder');

    console.log('PHASE_16_AI_INTELLIGENCE_ALL_CHECKS_PASSED');
    console.log(JSON.stringify({ count: checks.length, checks }, null, 2));
  } finally {
    if (cleanup.albumIds.length) {
      await prisma.galleryMedia.deleteMany({ where: { albumId: { in: cleanup.albumIds } } }).catch(() => {});
      await prisma.galleryAlbum.deleteMany({ where: { id: { in: cleanup.albumIds } } }).catch(() => {});
    }
    if (cleanup.eventIds.length) {
      await prisma.eventChecklistItem.deleteMany({ where: { eventId: { in: cleanup.eventIds } } }).catch(() => {});
      await prisma.eventExpense.deleteMany({ where: { eventId: { in: cleanup.eventIds } } }).catch(() => {});
      await prisma.eventBudget.deleteMany({ where: { eventId: { in: cleanup.eventIds } } }).catch(() => {});
      await prisma.event.deleteMany({ where: { id: { in: cleanup.eventIds } } }).catch(() => {});
    }
    if (cleanup.userIds.length) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: cleanup.userIds } } }).catch(() => {});
      await prisma.organizerProfile.deleteMany({ where: { userId: { in: cleanup.userIds } } }).catch(() => {});
      await prisma.userRole.deleteMany({ where: { userId: { in: cleanup.userIds } } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: { in: cleanup.userIds } } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  try {
    await runPhase16Tests();
  } finally {
    await prisma.$disconnect();
  }
}
