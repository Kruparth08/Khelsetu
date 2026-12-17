import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { toIdString } from '../utils/crypto.js';
import { buildTabularReportPdfBuffer } from '../utils/reportPdf.js';

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function computeAgeYears(dob) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 86400_000));
}

function buildDateRange({ startDate, endDate }) {
  const gte = startDate ? new Date(startDate) : null;
  const lte = endDate ? new Date(endDate) : null;
  if (gte && Number.isNaN(gte.getTime())) {
    throw new AppError('Invalid startDate filter', 400, { code: 'INVALID_DATE_FILTER' });
  }
  if (lte && Number.isNaN(lte.getTime())) {
    throw new AppError('Invalid endDate filter', 400, { code: 'INVALID_DATE_FILTER' });
  }
  if (lte && endDate && endDate.length <= 10) {
    lte.setUTCHours(23, 59, 59, 999);
  }
  if (!gte && !lte) return null;
  return { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) };
}

async function resolveEventWhere({ organizerId, filters }) {
  const where = { deletedAt: null };
  if (organizerId) where.organizerId = BigInt(organizerId);

  if (filters.eventId) {
    const eid = BigInt(filters.eventId);
    if (organizerId) {
      const ev = await prisma.event.findFirst({
        where: { id: eid, deletedAt: null },
        select: { organizerId: true },
      });
      if (!ev) throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
      if (ev.organizerId !== BigInt(organizerId)) {
        throw new AppError('You do not have permission to view reports for this event', 403, {
          code: 'FORBIDDEN',
        });
      }
    }
    where.id = eid;
  }

  if (filters.sport) {
    where.category = { name: { contains: filters.sport, mode: 'insensitive' } };
  }
  if (filters.city) {
    where.venue = { city: { contains: filters.city, mode: 'insensitive' } };
  }
  if (filters.status) {
    where.executionStatus = filters.status;
  }
  const createdRange = buildDateRange(filters);
  if (createdRange) {
    where.createdAt = createdRange;
  }
  return where;
}

function buildMonthKey(dt) {
  const d = new Date(dt);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatReportCsv({ title, generatedAt, filtersApplied, columns, rows }) {
  const metaLines = [
    `# Report,${csvCell(title)}`,
    `# Generated At,${csvCell(new Date(generatedAt).toISOString())}`,
    `# Filters,${csvCell(JSON.stringify(filtersApplied || {}))}`,
  ];
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => csvCell(row[c.key] ?? '')).join(','));
  return [...metaLines, header, ...body].join('\n');
}

export const reportsAnalyticsService = {
  /**
   * 15.3 Comprehensive analytics metrics scoped by role and filters.
   */
  async getAnalyticsSummary(query = {}, { organizerId = null } = {}) {
    const generatedAt = new Date().toISOString();
    const eventWhere = await resolveEventWhere({ organizerId, filters: query });
    const regCreatedRange = buildDateRange(query);

    const events = await prisma.event.findMany({
      where: eventWhere,
      orderBy: { startDate: 'desc' },
      include: {
        category: { select: { name: true } },
        venue: { select: { name: true, city: true, state: true } },
        budget: true,
        eventSponsors: { select: { amount: true } },
        payments: { where: { status: 'Success' }, select: { amount: true } },
        feedbacks: { select: { rating: true } },
      },
    });

    const eventIds = events.map((e) => e.id);
    const [registrations, volunteerAssignments] = eventIds.length
      ? await Promise.all([
          prisma.registration.findMany({
            where: {
              eventId: { in: eventIds },
              ...(regCreatedRange ? { registeredAt: regCreatedRange } : {}),
            },
            include: {
              event: { select: { category: { select: { name: true } } } },
              participant: { select: { dob: true, gender: true } },
            },
          }),
          prisma.volunteerAssignment.findMany({
            where: { eventId: { in: eventIds } },
            select: { department: true, status: true, roleTitle: true },
          }),
        ])
      : [[], []];

    // 1. Events created per month
    const eventsMonthMap = new Map();
    for (const ev of events) {
      const k = buildMonthKey(ev.createdAt);
      eventsMonthMap.set(k, (eventsMonthMap.get(k) || 0) + 1);
    }
    const eventsPerMonth = Array.from(eventsMonthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));

    // 2. Registrations by month and sport
    const regMonthMap = new Map();
    const regSportMap = new Map();
    for (const r of registrations) {
      const m = buildMonthKey(r.registeredAt);
      const sport = r.event?.category?.name || 'Other';
      regMonthMap.set(m, (regMonthMap.get(m) || 0) + 1);
      regSportMap.set(sport, (regSportMap.get(sport) || 0) + 1);
    }
    const registrationsByMonth = Array.from(regMonthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));
    const registrationsBySport = Array.from(regSportMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([sport, count]) => ({ sport, count }));

    // 3. Events by location & status
    const locMap = new Map();
    for (const ev of events) {
      const city = ev.venue?.city || 'Unspecified';
      if (!locMap.has(city)) {
        locMap.set(city, { city, total: 0, upcoming: 0, ongoing: 0, completed: 0, cancelled: 0 });
      }
      const bucket = locMap.get(city);
      bucket.total += 1;
      const key = String(ev.executionStatus || 'Upcoming').toLowerCase();
      if (bucket[key] !== undefined) bucket[key] += 1;
    }
    const eventsByLocationAndStatus = Array.from(locMap.values()).sort((a, b) => b.total - a.total);

    // 4. Participation by age & gender division
    const ageBuckets = { Under18: 0, '18-25': 0, '26-35': 0, '36-50': 0, '50+': 0, Unknown: 0 };
    const genderMap = { Male: 0, Female: 0, Other: 0, Unknown: 0 };
    for (const r of registrations) {
      const age = computeAgeYears(r.participant?.dob);
      if (age === null) ageBuckets.Unknown += 1;
      else if (age < 18) ageBuckets.Under18 += 1;
      else if (age <= 25) ageBuckets['18-25'] += 1;
      else if (age <= 35) ageBuckets['26-35'] += 1;
      else if (age <= 50) ageBuckets['36-50'] += 1;
      else ageBuckets['50+'] += 1;

      const g = r.participant?.gender || 'Unknown';
      genderMap[g] = (genderMap[g] || 0) + 1;
    }

    // 5. Revenue by event & overall attendance/completion
    const revenueByEvent = events.slice(0, 20).map((ev) => {
      const regRev = ev.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
      const sponRev = ev.eventSponsors.reduce((s, es) => s + Number(es.amount || 0), 0);
      const expenses = Number(ev.budget?.actualExpenses || 0);
      return {
        eventId: toIdString(ev.id),
        title: ev.title,
        sport: ev.category?.name || 'General',
        city: ev.venue?.city || 'TBD',
        registrationRevenue: regRev,
        sponsorshipRevenue: sponRev,
        totalRevenue: regRev + sponRev,
        actualExpenses: expenses,
        netBalance: regRev + sponRev - expenses,
      };
    });

    const activeRegs = registrations.filter((r) => r.status !== 'Cancelled');
    const checkedInRegs = activeRegs.filter((r) => r.attendanceStatus === 'CheckedIn');
    const completedEvents = events.filter((e) => e.executionStatus === 'Completed').length;

    const attendanceAndCompletionRates = {
      totalActiveRegistrations: activeRegs.length,
      checkedInCount: checkedInRegs.length,
      attendanceRatePct: activeRegs.length
        ? Number(((checkedInRegs.length / activeRegs.length) * 100).toFixed(1))
        : 0,
      totalEvents: events.length,
      completedEvents,
      eventCompletionRatePct: events.length
        ? Number(((completedEvents / events.length) * 100).toFixed(1))
        : 0,
    };

    // 6. Volunteer distribution
    const volDeptMap = new Map();
    const volStatusMap = new Map();
    for (const v of volunteerAssignments) {
      const dept = v.department || 'General Operations';
      volDeptMap.set(dept, (volDeptMap.get(dept) || 0) + 1);
      volStatusMap.set(v.status, (volStatusMap.get(v.status) || 0) + 1);
    }

    // 7. Average event ratings
    let ratingSum = 0;
    let ratingCount = 0;
    const ratingByEvent = [];
    for (const ev of events) {
      if (ev.feedbacks.length > 0) {
        const sum = ev.feedbacks.reduce((s, f) => s + f.rating, 0);
        ratingSum += sum;
        ratingCount += ev.feedbacks.length;
        ratingByEvent.push({
          eventId: toIdString(ev.id),
          title: ev.title,
          averageRating: Number((sum / ev.feedbacks.length).toFixed(2)),
          reviewCount: ev.feedbacks.length,
        });
      }
    }

    return {
      generatedAt,
      filtersApplied: {
        startDate: query.startDate || null,
        endDate: query.endDate || null,
        eventId: query.eventId ? String(query.eventId) : null,
        sport: query.sport || null,
        city: query.city || null,
        status: query.status || null,
      },
      filterOptions: {
        events: events.map((e) => ({ id: toIdString(e.id), title: e.title })),
      },
      eventsPerMonth,
      registrationsByMonth,
      registrationsBySport,
      eventsByLocationAndStatus,
      participationByAgeAndDivision: {
        ageGroups: Object.entries(ageBuckets).map(([label, count]) => ({ label, count })),
        genderDivisions: Object.entries(genderMap).map(([label, count]) => ({ label, count })),
      },
      revenueByEvent,
      attendanceAndCompletionRates,
      volunteerDistribution: {
        totalAssignments: volunteerAssignments.length,
        byDepartment: Array.from(volDeptMap.entries()).map(([department, count]) => ({
          department,
          count,
        })),
        byStatus: Array.from(volStatusMap.entries()).map(([status, count]) => ({ status, count })),
      },
      averageEventRating: {
        overallAverage: ratingCount ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
        totalReviews: ratingCount,
        byEvent: ratingByEvent.sort((a, b) => b.averageRating - a.averageRating).slice(0, 12),
      },
    };
  },

  /**
   * 15.1 (Admin) & 15.2 (Organizer) Detailed Filtered Reports with JSON, CSV, and PDF output.
   */
  async buildRoleReport({ roleScope, actorId, query = {} }) {
    const isAdmin = roleScope === 'Admin';
    const organizerId = isAdmin ? null : actorId;
    const generatedAt = new Date().toISOString();
    const dateRange = buildDateRange(query);
    const eventWhere = await resolveEventWhere({ organizerId, filters: query });

    const defaultReportType = isAdmin ? 'event' : 'event_summary';
    const reportType = query.reportType || defaultReportType;

    let title = 'Report';
    let columns = [];
    let rows = [];
    let kpis = [];

    if (isAdmin && reportType === 'user_role') {
      title = 'Admin User & Role Report';
      const users = await prisma.user.findMany({
        where: { deletedAt: null, ...(dateRange ? { createdAt: dateRange } : {}) },
        orderBy: { createdAt: 'desc' },
        include: { userRoles: { include: { role: true } } },
      });
      columns = [
        { key: 'id', label: 'User ID' },
        { key: 'name', label: 'Full Name' },
        { key: 'email', label: 'Email' },
        { key: 'roles', label: 'Roles' },
        { key: 'status', label: 'Status' },
        { key: 'verified', label: 'Verified' },
        { key: 'city', label: 'City' },
        { key: 'createdAt', label: 'Joined At' },
      ];
      rows = users.map((u) => ({
        id: toIdString(u.id),
        name: `${u.firstName} ${u.lastName}`,
        email: u.email,
        roles: u.userRoles.map((ur) => ur.role.name).join(', '),
        status: u.status,
        verified: u.isVerified ? 'Yes' : 'No',
        city: u.city || '—',
        createdAt: u.createdAt.toISOString().slice(0, 10),
      }));
      kpis = [
        { label: 'Total Users', value: users.length },
        { label: 'Active Users', value: users.filter((u) => u.status === 'Active').length },
        { label: 'Verified', value: users.filter((u) => u.isVerified).length },
      ];
    } else if (isAdmin && reportType === 'organizer') {
      title = 'Admin Organizer Portfolio Report';
      const organizers = await prisma.organizerProfile.findMany({
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              status: true,
              organizedEvents: {
                where: { deletedAt: null },
                include: { payments: { where: { status: 'Success' }, select: { amount: true } } },
              },
            },
          },
        },
      });
      columns = [
        { key: 'organizationName', label: 'Organization' },
        { key: 'contactName', label: 'Owner' },
        { key: 'email', label: 'Email' },
        { key: 'verified', label: 'Approved' },
        { key: 'eventsCount', label: 'Events' },
        { key: 'totalRegistrations', label: 'Registrations' },
        { key: 'revenue', label: 'Payment Revenue (INR)' },
      ];
      rows = organizers.map((o) => {
        const evs = o.user?.organizedEvents || [];
        const regs = evs.reduce((s, e) => s + Number(e.registeredCount || 0), 0);
        const rev = evs.reduce(
          (s, e) => s + e.payments.reduce((ps, p) => ps + Number(p.amount || 0), 0),
          0
        );
        return {
          organizationName: o.organizationName,
          contactName: `${o.user.firstName} ${o.user.lastName}`,
          email: o.user.email,
          verified: o.isApproved ? 'Approved' : 'Pending',
          eventsCount: evs.length,
          totalRegistrations: regs,
          revenue: rev.toFixed(2),
        };
      });
      kpis = [
        { label: 'Organizers', value: organizers.length },
        { label: 'Approved Orgs', value: organizers.filter((o) => o.isApproved).length },
      ];
    } else if (
      (isAdmin && ['event', 'event_performance', 'event_revenue'].includes(reportType)) ||
      (!isAdmin && ['event_summary', 'budget_expense'].includes(reportType))
    ) {
      title =
        reportType === 'event_revenue'
          ? 'Admin Event Revenue & Financial Report'
          : reportType === 'event_performance'
            ? 'Admin Event Performance Report'
            : reportType === 'budget_expense'
              ? 'Organizer Budget & Expense Report'
              : isAdmin
                ? 'Admin Event Master Report'
                : 'Organizer Event Summary Report';

      const events = await prisma.event.findMany({
        where: eventWhere,
        orderBy: { startDate: 'desc' },
        include: {
          category: { select: { name: true } },
          venue: { select: { name: true, city: true } },
          organizer: { select: { firstName: true, lastName: true } },
          budget: true,
          expenses: { where: { isArchived: false } },
          eventSponsors: { select: { amount: true } },
          payments: { where: { status: 'Success' }, select: { amount: true } },
          registrations: { select: { status: true, attendanceStatus: true } },
          feedbacks: { select: { rating: true } },
        },
      });

      if (reportType === 'budget_expense') {
        columns = [
          { key: 'eventTitle', label: 'Event' },
          { key: 'targetBudget', label: 'Target Budget' },
          { key: 'estimatedExpenses', label: 'Est. Line Cost' },
          { key: 'actualExpenses', label: 'Actual Spend' },
          { key: 'remainingBudget', label: 'Remaining' },
          { key: 'collectedIncome', label: 'Collected Income' },
          { key: 'surplusDeficit', label: 'Surplus/Deficit' },
        ];
        rows = events.map((e) => {
          const target = Number(e.budget?.targetBudget || 0);
          const est = e.expenses.reduce((s, x) => s + Number(x.estimatedCost || 0), 0);
          const act = e.expenses.reduce((s, x) => s + Number(x.actualCost || 0), 0);
          const income =
            e.payments.reduce((s, p) => s + Number(p.amount || 0), 0) +
            e.eventSponsors.reduce((s, es) => s + Number(es.amount || 0), 0);
          return {
            eventTitle: e.title,
            targetBudget: target.toFixed(2),
            estimatedExpenses: est.toFixed(2),
            actualExpenses: act.toFixed(2),
            remainingBudget: (target - act).toFixed(2),
            collectedIncome: income.toFixed(2),
            surplusDeficit: (income - act).toFixed(2),
          };
        });
      } else {
        columns = [
          { key: 'title', label: 'Event Title' },
          { key: 'sport', label: 'Sport' },
          { key: 'city', label: 'City' },
          { key: 'status', label: 'Status' },
          { key: 'capacity', label: 'Capacity' },
          { key: 'checkedIn', label: 'Checked-In' },
          { key: 'revenue', label: 'Revenue (INR)' },
          { key: 'avgRating', label: 'Avg Rating' },
        ];
        rows = events.map((e) => {
          const regRev = e.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
          const sponRev = e.eventSponsors.reduce((s, es) => s + Number(es.amount || 0), 0);
          const checked = e.registrations.filter((r) => r.attendanceStatus === 'CheckedIn').length;
          const avgRating = e.feedbacks.length
            ? (e.feedbacks.reduce((s, f) => s + f.rating, 0) / e.feedbacks.length).toFixed(1)
            : 'N/A';
          return {
            title: e.title,
            sport: e.category?.name || 'General',
            city: e.venue?.city || 'TBD',
            status: `${e.approvalStatus}/${e.executionStatus}`,
            capacity: `${e.registeredCount}/${e.maxCapacity}`,
            checkedIn: checked,
            revenue: (regRev + sponRev).toFixed(2),
            avgRating,
          };
        });
      }
      kpis = [
        { label: 'Events Included', value: events.length },
        {
          label: 'Total Capacity Filled',
          value: events.reduce((s, e) => s + Number(e.registeredCount || 0), 0),
        },
        {
          label: 'Total Revenue (INR)',
          value: events
            .reduce(
              (s, e) =>
                s +
                e.payments.reduce((ps, p) => ps + Number(p.amount || 0), 0) +
                e.eventSponsors.reduce((ss, es) => ss + Number(es.amount || 0), 0),
              0
            )
            .toFixed(0),
        },
      ];
    } else if (
      (isAdmin && reportType === 'participant_registration') ||
      (!isAdmin && ['registration_participant', 'attendance'].includes(reportType))
    ) {
      title =
        reportType === 'attendance'
          ? 'Organizer Attendance & Check-In Report'
          : isAdmin
            ? 'Admin Participant & Registration Report'
            : 'Organizer Registration & Participant Report';
      const regs = await prisma.registration.findMany({
        where: {
          event: eventWhere,
          ...(dateRange ? { registeredAt: dateRange } : {}),
        },
        orderBy: { registeredAt: 'desc' },
        include: {
          event: { select: { title: true } },
          participant: { select: { firstName: true, lastName: true, email: true, city: true } },
        },
      });
      columns = [
        { key: 'registrationCode', label: 'Code' },
        { key: 'participantName', label: 'Participant' },
        { key: 'email', label: 'Email' },
        { key: 'eventTitle', label: 'Event' },
        { key: 'status', label: 'Reg Status' },
        { key: 'attendance', label: 'Attendance' },
        { key: 'bibNumber', label: 'BIB' },
        { key: 'fee', label: 'Fee (INR)' },
      ];
      rows = regs.map((r) => ({
        registrationCode: r.registrationCode,
        participantName: `${r.participant.firstName} ${r.participant.lastName}`,
        email: r.participant.email,
        eventTitle: r.event.title,
        status: r.status,
        attendance: r.attendanceStatus,
        bibNumber: r.bibNumber || '—',
        fee: Number(r.feeAmount || 0).toFixed(2),
      }));
      kpis = [
        { label: 'Total Registrations', value: regs.length },
        { label: 'Confirmed', value: regs.filter((r) => r.status === 'Confirmed').length },
        { label: 'Checked-In', value: regs.filter((r) => r.attendanceStatus === 'CheckedIn').length },
      ];
    } else if (
      (isAdmin && reportType === 'volunteer_attendance') ||
      (!isAdmin && reportType === 'volunteer')
    ) {
      title = isAdmin ? 'Admin Volunteer & Attendance Report' : 'Organizer Volunteer Operations Report';
      const vols = await prisma.volunteerAssignment.findMany({
        where: { event: eventWhere },
        orderBy: { createdAt: 'desc' },
        include: {
          event: { select: { title: true } },
          volunteer: { select: { firstName: true, lastName: true, email: true } },
          tasks: { select: { status: true } },
        },
      });
      columns = [
        { key: 'volunteerName', label: 'Volunteer' },
        { key: 'email', label: 'Email' },
        { key: 'eventTitle', label: 'Event' },
        { key: 'department', label: 'Department' },
        { key: 'roleTitle', label: 'Role' },
        { key: 'status', label: 'Status' },
        { key: 'tasksCompleted', label: 'Tasks Done' },
        { key: 'rating', label: 'Rating' },
      ];
      rows = vols.map((v) => ({
        volunteerName: `${v.volunteer.firstName} ${v.volunteer.lastName}`,
        email: v.volunteer.email,
        eventTitle: v.event.title,
        department: v.department || 'General',
        roleTitle: v.roleTitle,
        status: v.status,
        tasksCompleted: `${v.tasks.filter((t) => t.status === 'Completed').length}/${v.tasks.length}`,
        rating: v.performanceRating ?? '—',
      }));
      kpis = [
        { label: 'Assignments', value: vols.length },
        { label: 'Checked In', value: vols.filter((v) => Boolean(v.checkedInAt)).length },
      ];
    } else if (
      (isAdmin && reportType === 'payment_refund') ||
      (!isAdmin && reportType === 'payment_summary')
    ) {
      title = isAdmin ? 'Admin Payment & Refund Report' : 'Organizer Payment & Refund Summary';
      const [payments, refunds] = await Promise.all([
        prisma.payment.findMany({
          where: { event: eventWhere, ...(dateRange ? { createdAt: dateRange } : {}) },
          orderBy: { createdAt: 'desc' },
          include: {
            event: { select: { title: true } },
            user: { select: { firstName: true, lastName: true, email: true } },
            registration: { select: { registrationCode: true } },
          },
        }),
        prisma.refundRequest.findMany({
          where: { event: eventWhere },
          select: { status: true, amount: true },
        }),
      ]);
      columns = [
        { key: 'eventTitle', label: 'Event' },
        { key: 'regCode', label: 'Registration' },
        { key: 'payer', label: 'Payer' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: 'status', label: 'Payment Status' },
        { key: 'gatewayOrderId', label: 'Order ID' },
        { key: 'date', label: 'Date' },
      ];
      rows = payments.map((p) => ({
        eventTitle: p.event.title,
        regCode: p.registration?.registrationCode || '—',
        payer: `${p.user.firstName} ${p.user.lastName}`,
        amount: Number(p.amount).toFixed(2),
        status: p.status,
        gatewayOrderId: p.gatewayOrderId || '—',
        date: p.createdAt.toISOString().slice(0, 10),
      }));
      const successAmt = payments
        .filter((p) => p.status === 'Success')
        .reduce((s, p) => s + Number(p.amount), 0);
      const refundAmt = refunds
        .filter((rf) => ['Approved', 'Processed'].includes(rf.status))
        .reduce((s, rf) => s + Number(rf.amount), 0);
      kpis = [
        { label: 'Transactions', value: payments.length },
        { label: 'Gross Collected (INR)', value: successAmt.toFixed(0) },
        { label: 'Approved/Processed Refunds', value: refundAmt.toFixed(0) },
      ];
    } else if (reportType === 'sponsorship') {
      title = isAdmin ? 'Admin Sponsorship Portfolio Report' : 'Organizer Sponsorship Report';
      const items = await prisma.eventSponsor.findMany({
        where: { event: eventWhere },
        orderBy: [{ displayPosition: 'asc' }, { createdAt: 'desc' }],
        include: {
          sponsor: true,
          event: { select: { title: true } },
        },
      });
      columns = [
        { key: 'sponsorName', label: 'Sponsor' },
        { key: 'eventTitle', label: 'Event' },
        { key: 'tier', label: 'Tier' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: 'contact', label: 'Contact Email' },
        { key: 'agreement', label: 'MOU Agreement' },
      ];
      rows = items.map((es) => ({
        sponsorName: es.sponsor.name,
        eventTitle: es.event.title,
        tier: es.tier,
        amount: es.amount !== null ? Number(es.amount).toFixed(2) : 'In-Kind',
        contact: es.sponsor.contactEmail || '—',
        agreement: es.agreementUrl ? 'Attached' : 'None',
      }));
      kpis = [
        { label: 'Sponsor Links', value: items.length },
        {
          label: 'Total Committed (INR)',
          value: items.reduce((s, i) => s + Number(i.amount || 0), 0).toFixed(0),
        },
      ];
    } else if (!isAdmin && reportType === 'results') {
      title = 'Organizer Official Results Report';
      const resRows = await prisma.eventResult.findMany({
        where: { event: eventWhere },
        orderBy: [{ eventId: 'desc' }, { rank: 'asc' }],
        include: {
          event: { select: { title: true } },
          participant: { select: { firstName: true, lastName: true } },
          team: { select: { teamName: true } },
        },
      });
      columns = [
        { key: 'eventTitle', label: 'Event' },
        { key: 'competitor', label: 'Competitor' },
        { key: 'category', label: 'Category' },
        { key: 'rank', label: 'Rank' },
        { key: 'medal', label: 'Medal' },
        { key: 'scoreOrTime', label: 'Score / Time' },
        { key: 'published', label: 'Published' },
      ];
      rows = resRows.map((r) => ({
        eventTitle: r.event.title,
        competitor:
          r.competitorLabel ||
          r.team?.teamName ||
          (r.participant ? `${r.participant.firstName} ${r.participant.lastName}` : '—'),
        category: r.categoryLabel || 'Open',
        rank: r.rank ?? '—',
        medal: r.medal || '—',
        scoreOrTime: r.scoreOrTime || '—',
        published: r.isPublished ? 'Yes' : 'Draft',
      }));
      kpis = [
        { label: 'Result Rows', value: resRows.length },
        { label: 'Published', value: resRows.filter((r) => r.isPublished).length },
      ];
    } else if (!isAdmin && reportType === 'feedback_rating') {
      title = 'Organizer Feedback & Rating Report';
      const fbs = await prisma.feedback.findMany({
        where: { event: eventWhere },
        orderBy: { createdAt: 'desc' },
        include: { event: { select: { title: true } } },
      });
      columns = [
        { key: 'eventTitle', label: 'Event' },
        { key: 'author', label: 'Author' },
        { key: 'rating', label: 'Rating / 5' },
        { key: 'comment', label: 'Comment' },
        { key: 'status', label: 'Visibility' },
      ];
      rows = fbs.map((f) => ({
        eventTitle: f.event?.title || 'General',
        author: f.authorName,
        rating: f.rating,
        comment: f.comment,
        status: f.isHidden ? 'Hidden' : f.isApproved ? 'Approved' : 'Pending',
      }));
      const avg = fbs.length
        ? (fbs.reduce((s, f) => s + f.rating, 0) / fbs.length).toFixed(2)
        : '0.00';
      kpis = [
        { label: 'Total Reviews', value: fbs.length },
        { label: 'Average Rating', value: `${avg} / 5` },
      ];
    } else {
      throw new AppError(`Unsupported reportType "${reportType}" for ${roleScope}`, 400, {
        code: 'INVALID_REPORT_TYPE',
      });
    }

    const filtersApplied = {
      startDate: query.startDate || null,
      endDate: query.endDate || null,
      eventId: query.eventId ? String(query.eventId) : null,
      sport: query.sport || null,
      city: query.city || null,
      status: query.status || null,
    };

    if (query.format === 'csv') {
      const csv = formatReportCsv({ title, generatedAt, filtersApplied, columns, rows });
      return { format: 'csv', filename: `${reportType}-report.csv`, csv };
    }

    if (query.format === 'pdf') {
      const pdfBuffer = await buildTabularReportPdfBuffer({
        title,
        roleScope,
        generatedAt,
        filtersApplied,
        kpis,
        columns,
        rows,
      });
      return { format: 'pdf', filename: `${reportType}-report.pdf`, pdfBuffer };
    }

    const page = Number(query.page || 1);
    const limit = Number(query.limit || 25);
    const total = rows.length;
    const pagedRows = rows.slice((page - 1) * limit, page * limit);

    return {
      format: 'json',
      report: {
        reportType,
        title,
        roleScope,
        generatedAt,
        filtersApplied,
        kpis,
        columns,
        rows: pagedRows,
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      },
    };
  },
};
