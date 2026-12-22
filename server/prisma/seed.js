import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function seedRoles() {
  const roles = ['Admin', 'Organizer', 'Participant', 'Volunteer'];
  const roleMap = {};
  for (const name of roles) {
    roleMap[name] = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  return roleMap;
}

async function seedCategories() {
  const categories = [
    {
      name: 'Athletics',
      description: 'Track, marathon, and road running events',
      imageUrl: '/media/athletics.svg',
      displayOrder: 1,
      subcategories: [
        { name: '5K Run', description: '5 kilometer community road run' },
        { name: 'Half Marathon', description: '21.1 kilometer endurance race' },
      ],
    },
    {
      name: 'Cricket',
      description: 'Tournaments, leagues, and knockout matches',
      imageUrl: '/media/cricket.svg',
      displayOrder: 2,
      subcategories: [
        { name: 'T20 Tournament', description: '20-over knockout or league format' },
        { name: 'Box Cricket', description: 'Short-format indoor/turf box cricket' },
      ],
    },
    {
      name: 'Football',
      description: '5-a-side, 7-a-side, and full-pitch tournaments',
      imageUrl: '/media/football.svg',
      displayOrder: 3,
      subcategories: [
        { name: '7-a-Side', description: 'Short-format 7-a-side football league' },
        { name: '11-a-Side', description: 'Full-pitch regulation football tournament' },
      ],
    },
    {
      name: 'Badminton',
      description: 'Singles, doubles, and mixed doubles championships',
      imageUrl: '/media/badminton.svg',
      displayOrder: 4,
      subcategories: [
        { name: 'Open Singles', description: 'Open age singles badminton tournament' },
        { name: 'Doubles Cup', description: 'Men, women, and mixed doubles championship' },
      ],
    },
  ];

  const categoryMap = {};
  const subcategoryMap = {};

  for (const cat of categories) {
    const savedCategory = await prisma.eventCategory.upsert({
      where: { name: cat.name },
      update: {
        description: cat.description,
        imageUrl: cat.imageUrl,
        displayOrder: cat.displayOrder,
      },
      create: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        displayOrder: cat.displayOrder,
      },
    });
    categoryMap[cat.name] = savedCategory;

    for (const sub of cat.subcategories) {
      const savedSub = await prisma.eventSubcategory.upsert({
        where: {
          categoryId_name: {
            categoryId: savedCategory.id,
            name: sub.name,
          },
        },
        update: { description: sub.description },
        create: {
          categoryId: savedCategory.id,
          name: sub.name,
          description: sub.description,
        },
      });
      subcategoryMap[`${cat.name}:${sub.name}`] = savedSub;
    }
  }

  return { categoryMap, subcategoryMap };
}

async function seedDemoUsers(roleMap) {
  const defaultPassword = process.env.SEED_DEMO_PASSWORD || 'KhelSetu@123';
  const passwordHash = await bcrypt.hash(defaultPassword, 12);
  const now = new Date();

  const demoUsers = [
    {
      key: 'admin',
      firstName: 'Aarav',
      lastName: 'Mehta',
      email: 'admin@khelsetu.in',
      phoneNo: '9800000001',
      city: 'Ahmedabad',
      state: 'Gujarat',
      role: 'Admin',
    },
    {
      key: 'organizer',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'organizer@khelsetu.in',
      phoneNo: '9800000002',
      city: 'Pune',
      state: 'Maharashtra',
      role: 'Organizer',
      organizerProfile: {
        organizationName: 'Navrang Sports Collective',
        organizationType: 'Sports Club',
        contactEmail: 'organizer@khelsetu.in',
        contactPhone: '9800000002',
        website: 'https://khelsetu.in',
        description: 'Community athletics, cricket, football, and badminton organizers.',
        isApproved: true,
      },
    },
    {
      key: 'participant',
      firstName: 'Rohan',
      lastName: 'Patel',
      email: 'participant@khelsetu.in',
      phoneNo: '9800000003',
      city: 'Surat',
      state: 'Gujarat',
      role: 'Participant',
      participantProfile: {
        emergencyContactName: 'Neha Patel',
        emergencyContactPhone: '9800000099',
        bloodGroup: 'O+',
      },
    },
    {
      key: 'volunteer',
      firstName: 'Kavya',
      lastName: 'Nair',
      email: 'volunteer@khelsetu.in',
      phoneNo: '9800000004',
      city: 'Bengaluru',
      state: 'Karnataka',
      role: 'Volunteer',
      volunteerProfile: {
        skills: 'Registration Desk, First Aid Support, Gate Check-in',
        availability: 'Weekends & Morning Shifts',
        preferredRole: 'Check-in Coordinator',
        tshirtSize: 'M',
        emergencyContactPhone: '9800000088',
      },
    },
  ];

  const usersByKey = {};

  for (const item of demoUsers) {
    const savedUser = await prisma.user.upsert({
      where: { email: item.email },
      update: {
        firstName: item.firstName,
        lastName: item.lastName,
        status: 'Active',
        isVerified: true,
        emailVerifiedAt: now,
      },
      create: {
        firstName: item.firstName,
        lastName: item.lastName,
        email: item.email,
        phoneNo: item.phoneNo,
        passwordHash,
        city: item.city,
        state: item.state,
        status: 'Active',
        isVerified: true,
        emailVerifiedAt: now,
        termsAcceptedAt: now,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: savedUser.id,
          roleId: roleMap[item.role].id,
        },
      },
      update: {},
      create: {
        userId: savedUser.id,
        roleId: roleMap[item.role].id,
      },
    });

    if (item.organizerProfile) {
      await prisma.organizerProfile.upsert({
        where: { userId: savedUser.id },
        update: item.organizerProfile,
        create: { userId: savedUser.id, ...item.organizerProfile },
      });
    }
    if (item.participantProfile) {
      await prisma.participantProfile.upsert({
        where: { userId: savedUser.id },
        update: item.participantProfile,
        create: { userId: savedUser.id, ...item.participantProfile },
      });
    }
    if (item.volunteerProfile) {
      await prisma.volunteerProfile.upsert({
        where: { userId: savedUser.id },
        update: item.volunteerProfile,
        create: { userId: savedUser.id, ...item.volunteerProfile },
      });
    }

    usersByKey[item.key] = savedUser;
  }

  return usersByKey;
}

async function seedVenues() {
  const venueDefs = [
    {
      name: 'Sabarmati Riverfront Sports Park',
      addressLine: 'West Bank Promenade, Near Usmanpura Garden',
      city: 'Ahmedabad',
      state: 'Gujarat',
      postalCode: '380014',
      mapLink: 'https://maps.google.com/?q=Sabarmati+Riverfront+Sports+Park+Ahmedabad',
      facilities: 'Warm-up track, hydration booths, bag drop, physiotherapy tent, parking',
      accessibilityInfo: 'Step-free spectator zones, wheelchair ramps, accessible restrooms',
    },
    {
      name: 'Balewadi Turf & Athletics Complex',
      addressLine: 'Mahalunge-Balewadi Sports City Road',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411045',
      mapLink: 'https://maps.google.com/?q=Balewadi+Sports+Complex+Pune',
      facilities: 'FIFA-grade turf, floodlights, team dugouts, locker rooms, medical bay',
      accessibilityInfo: 'Ground-level pitch entry and dedicated wheelchair seating bays',
    },
    {
      name: 'Koramangala Indoor Arena',
      addressLine: '80 Feet Road, 3rd Block, Koramangala',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560034',
      mapLink: 'https://maps.google.com/?q=Koramangala+Indoor+Stadium+Bengaluru',
      facilities: '8 wooden BWF courts, electronic scoreboards, player lounge, drinking water',
      accessibilityInfo: 'Elevator access to gallery, ramps at main entrance',
    },
  ];

  const venueMap = {};
  for (const v of venueDefs) {
    venueMap[v.city] = await prisma.venue.upsert({
      where: { name_city: { name: v.name, city: v.city } },
      update: v,
      create: v,
    });
  }
  return venueMap;
}

async function seedPublicEventsAndContent({ usersByKey, categoryMap, subcategoryMap, venueMap }) {
  const organizer = usersByKey.organizer;
  const admin = usersByKey.admin;
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  const sponsorsData = [
    {
      name: 'Veloce Sports Gear',
      slug: 'veloce-sports',
      logoUrl: '/media/sponsor-veloce.svg',
      website: 'https://example.org/veloce',
      tier: 'Title Partner',
      contactEmail: 'partners@velocesports.example',
      description: 'Performance running apparel, bibs, and match equipment partner.',
      displayOrder: 1,
    },
    {
      name: 'HydraPulse Nutrition',
      slug: 'hydrapulse-nutrition',
      logoUrl: '/media/sponsor-hydrapulse.svg',
      website: 'https://example.org/hydrapulse',
      tier: 'Hydration Partner',
      contactEmail: 'events@hydrapulse.example',
      description: 'Electrolyte hydration stations across marathons and league grounds.',
      displayOrder: 2,
    },
    {
      name: 'Apex Physio & Recovery',
      slug: 'apex-physio',
      logoUrl: '/media/sponsor-apex.svg',
      website: 'https://example.org/apexphysio',
      tier: 'Medical Partner',
      contactEmail: 'care@apexphysio.example',
      description: 'On-ground physiotherapy, injury screening, and post-match recovery lounges.',
      displayOrder: 3,
    },
  ];

  const sponsorMap = {};
  for (const sp of sponsorsData) {
    sponsorMap[sp.slug] = await prisma.sponsor.upsert({
      where: { slug: sp.slug },
      update: sp,
      create: sp,
    });
  }

  const eventsData = [
    {
      key: 'sabarmati-half-marathon',
      title: 'Sabarmati Dawn Half Marathon 2027',
      slug: 'sabarmati-dawn-half-marathon-2027',
      categoryId: categoryMap.Athletics.id,
      subcategoryId: subcategoryMap['Athletics:Half Marathon'].id,
      venueId: venueMap.Ahmedabad.id,
      bannerUrl: '/media/athletics.svg',
      shortSummary:
        'AIMS-style timed 21.1 km sunrise run along the Sabarmati Riverfront with live splits and finisher medals.',
      description:
        'Experience Ahmedabad’s flagship riverfront half marathon featuring closed traffic corridors, pacers for 1:45 to 2:30 finishes, hydration checkpoints every 2 km, medical response bikes, and electronic RFID BIB timing.',
      eventType: 'Marathon',
      participationType: 'Individual',
      eligibility: '18+ years; medical self-declaration required',
      ageGroup: '18-60+',
      participationCategory: 'Open / Veterans / Women',
      rules:
        'RFID timing BIB must be worn visibly on the chest. Cut-off time is 3 hours 15 minutes from flag-off.',
      requiredDocuments: 'Government Photo ID at BIB expo collection',
      facilitiesInfo: 'Aid stations every 2 km, bag drop, physiotherapy, finisher breakfast',
      accessibilityInfo: 'Hand-cycle start wave supported with escorted pace marshals',
      cancellationPolicy:
        '80% refund up to 14 days before race day; BIB transfer permitted until 7 days prior.',
      startDate: new Date(now.getTime() + 25 * dayMs),
      endDate: new Date(now.getTime() + 25 * dayMs + 5 * 3600 * 1000),
      regOpenDate: new Date(now.getTime() - 10 * dayMs),
      regCloseDate: new Date(now.getTime() + 20 * dayMs),
      isFree: false,
      registrationFee: '799.00',
      platformCharge: '40.00',
      maxCapacity: 500,
      registeredCount: 312,
      approvalStatus: 'Approved',
      publicationStatus: 'Published',
      executionStatus: 'Upcoming',
      isFeatured: true,
      publishedAt: new Date(now.getTime() - 8 * dayMs),
    },
    {
      key: 'riverfront-community-5k',
      title: 'Ahmedabad Community Fitness 5K Run',
      slug: 'ahmedabad-community-fitness-5k-run',
      categoryId: categoryMap.Athletics.id,
      subcategoryId: subcategoryMap['Athletics:5K Run'].id,
      venueId: venueMap.Ahmedabad.id,
      bannerUrl: '/media/athletics.svg',
      shortSummary:
        'Free neighborhood 5K morning run welcoming first-time runners, families, and student clubs.',
      description:
        'Join fellow runners for a scenic, beginner-friendly 5 km route along the Sabarmati promenade. Zero entry fee, guided warm-up session, hydration points, and digital completion certificates for all checked-in participants.',
      eventType: 'Community Run',
      participationType: 'Individual',
      eligibility: '12+ years (minors require guardian consent)',
      ageGroup: 'All Ages (12+)',
      participationCategory: 'Fun Run & Junior',
      rules: 'Report 30 minutes prior for check-in scan and warm-up.',
      requiredDocuments: 'QR Pass & Student/Photo ID',
      facilitiesInfo: 'Drinking water, first-aid booth, warm-up Zumba stage',
      accessibilityInfo: 'Wide flat paved track suitable for strollers and wheelchairs',
      cancellationPolicy: 'Free entry; please cancel registration 24h ahead to free up slots.',
      startDate: new Date(now.getTime() + 12 * dayMs),
      endDate: new Date(now.getTime() + 12 * dayMs + 3 * 3600 * 1000),
      regOpenDate: new Date(now.getTime() - 15 * dayMs),
      regCloseDate: new Date(now.getTime() + 10 * dayMs),
      isFree: true,
      registrationFee: '0.00',
      platformCharge: '0.00',
      maxCapacity: 300,
      registeredCount: 215,
      approvalStatus: 'Approved',
      publicationStatus: 'Published',
      executionStatus: 'Upcoming',
      isFeatured: true,
      publishedAt: new Date(now.getTime() - 5 * dayMs),
    },
    {
      key: 'pune-premier-t20',
      title: 'Deccan Premier Inter-Club T20 Cup',
      slug: 'deccan-premier-inter-club-t20-cup',
      categoryId: categoryMap.Cricket.id,
      subcategoryId: subcategoryMap['Cricket:T20 Tournament'].id,
      venueId: venueMap.Pune.id,
      bannerUrl: '/media/cricket.svg',
      shortSummary:
        '16-squad knockout leather-ball T20 tournament with live scorers, neutral umpires, and team awards.',
      description:
        'Clubs and corporate squads across Maharashtra compete in a floodlit T20 knockout championship at Balewadi Turf Complex. Includes match balls, certified panel umpires, team dugout refreshments, and official leaderboard standings.',
      eventType: 'Tournament',
      participationType: 'Team',
      teamSize: 11,
      minTeamSize: 11,
      maxTeamSize: 11,
      eligibility: 'Registered squads of 11 players (16+ years)',
      ageGroup: 'Open Men & Club',
      participationCategory: 'Team Knockout (11-15 Players)',
      rules: 'Standard ICC T20 fielding restrictions; white-ball colored kit required.',
      requiredDocuments: 'Team roster & captain government ID',
      facilitiesInfo: 'Floodlit grounds, team dressing rooms, live scoring board, physio bay',
      accessibilityInfo: 'Accessible spectator pavilion and parking',
      cancellationPolicy: 'Full refund if cancelled by organizer due to rain; 50% until 10 days out.',
      startDate: new Date(now.getTime() + 34 * dayMs),
      endDate: new Date(now.getTime() + 38 * dayMs),
      regOpenDate: new Date(now.getTime() - 4 * dayMs),
      regCloseDate: new Date(now.getTime() + 26 * dayMs),
      isFree: false,
      registrationFee: '3500.00',
      platformCharge: '150.00',
      maxCapacity: 16,
      registeredCount: 11,
      approvalStatus: 'Approved',
      publicationStatus: 'Published',
      executionStatus: 'Upcoming',
      isFeatured: true,
      publishedAt: new Date(now.getTime() - 3 * dayMs),
    },
    {
      key: 'balewadi-7s-football',
      title: 'Western Turf 7-a-Side Football League',
      slug: 'western-turf-7-a-side-football-league',
      categoryId: categoryMap.Football.id,
      subcategoryId: subcategoryMap['Football:7-a-Side'].id,
      venueId: venueMap.Pune.id,
      bannerUrl: '/media/football.svg',
      shortSummary:
        'Fast-paced weekend 7-a-side league under floodlights with group stages and Sunday finals.',
      description:
        'Bring your 7-a-side squad for two action-packed days of 25-minute halves on Balewadi FIFA-certified turf. Rolling substitutions permitted, certified referees assigned, and golden boot/glove trophies awarded.',
      eventType: 'League',
      participationType: 'Team',
      teamSize: 7,
      minTeamSize: 7,
      maxTeamSize: 7,
      eligibility: 'Under-25 & Open corporate/amateur squads (7 players per squad)',
      ageGroup: '17-35 Years',
      participationCategory: 'Open 7-a-Side',
      rules: 'No metal studs allowed on synthetic turf; shin guards mandatory.',
      requiredDocuments: 'Squad player IDs at check-in desk',
      facilitiesInfo: 'FIFA synthetic turf, hydration coolers, first aid, changing rooms',
      accessibilityInfo: 'Ground-floor dugout & accessible spectator stands',
      cancellationPolicy: '70% refund up to 7 days before tournament kick-off.',
      startDate: new Date(now.getTime() + 42 * dayMs),
      endDate: new Date(now.getTime() + 43 * dayMs),
      regOpenDate: new Date(now.getTime() - 2 * dayMs),
      regCloseDate: new Date(now.getTime() + 35 * dayMs),
      isFree: false,
      registrationFee: '2400.00',
      platformCharge: '100.00',
      maxCapacity: 24,
      registeredCount: 14,
      approvalStatus: 'Approved',
      publicationStatus: 'Published',
      executionStatus: 'Upcoming',
      isFeatured: false,
      publishedAt: new Date(now.getTime() - 2 * dayMs),
    },
    {
      key: 'bengaluru-badminton-masters',
      title: 'Bengaluru Open Badminton Masters',
      slug: 'bengaluru-open-badminton-masters',
      categoryId: categoryMap.Badminton.id,
      subcategoryId: subcategoryMap['Badminton:Open Singles'].id,
      venueId: venueMap.Bengaluru.id,
      bannerUrl: '/media/badminton.svg',
      shortSummary:
        'Completed state-level indoor badminton championship across 8 wooden courts with official rankings.',
      description:
        'Hosted at Koramangala Indoor Arena, bringing together 160 singles & doubles shuttlers across U-19 and Open divisions with feather shuttlecocks and live court scheduling.',
      eventType: 'Championship',
      participationType: 'Both',
      teamSize: null,
      minTeamSize: 1,
      maxTeamSize: 2,
      eligibility: 'Open & U-19 state players',
      ageGroup: 'U-19 & Open',
      participationCategory: 'Singles & Doubles',
      rules: 'BWF 21-point rally scoring format; non-marking shoes mandatory.',
      requiredDocuments: 'Age proof for U-19 category',
      facilitiesInfo: '8 wooden courts, gallery seating, stringing counter, cafe',
      accessibilityInfo: 'Lift access and wheelchair accessible restrooms',
      cancellationPolicy: 'Completed event — no active registrations.',
      startDate: new Date(now.getTime() - 22 * dayMs),
      endDate: new Date(now.getTime() - 20 * dayMs),
      regOpenDate: new Date(now.getTime() - 55 * dayMs),
      regCloseDate: new Date(now.getTime() - 25 * dayMs),
      isFree: false,
      registrationFee: '650.00',
      platformCharge: '30.00',
      maxCapacity: 160,
      registeredCount: 158,
      approvalStatus: 'Approved',
      publicationStatus: 'Published',
      executionStatus: 'Completed',
      isFeatured: false,
      publishedAt: new Date(now.getTime() - 50 * dayMs),
    },
    {
      key: 'internal-pending-draft',
      title: 'Unpublished Draft Box Cricket Night (Pending Approval)',
      slug: 'unpublished-draft-box-cricket-night',
      categoryId: categoryMap.Cricket.id,
      subcategoryId: subcategoryMap['Cricket:Box Cricket'].id,
      venueId: venueMap.Pune.id,
      bannerUrl: '/media/cricket.svg',
      shortSummary: 'Internal draft waiting for admin review; should never appear publicly.',
      description: 'Internal approval queue verification record.',
      eventType: 'League',
      participationType: 'Team',
      startDate: new Date(now.getTime() + 50 * dayMs),
      endDate: new Date(now.getTime() + 51 * dayMs),
      regOpenDate: new Date(now.getTime() + 5 * dayMs),
      regCloseDate: new Date(now.getTime() + 45 * dayMs),
      isFree: true,
      registrationFee: '0.00',
      platformCharge: '0.00',
      maxCapacity: 20,
      registeredCount: 0,
      approvalStatus: 'Pending',
      publicationStatus: 'Unpublished',
      executionStatus: 'Upcoming',
      isFeatured: false,
    },
  ];

  const eventMap = {};
  for (const ev of eventsData) {
    const { key, ...data } = ev;
    const saved = await prisma.event.upsert({
      where: { slug: data.slug },
      update: data,
      create: { organizerId: organizer.id, ...data },
    });
    eventMap[key] = saved;
  }

  // Event schedules for flagship upcoming marathon
  const marathon = eventMap['sabarmati-half-marathon'];
  await prisma.eventSchedule.deleteMany({ where: { eventId: marathon.id } });
  await prisma.eventSchedule.createMany({
    data: [
      {
        eventId: marathon.id,
        title: 'Gate Open & Bag Drop',
        description: 'Participants scan QR pass and check in belongings.',
        sessionDate: marathon.startDate,
        startTime: '05:00 AM',
        endTime: '05:45 AM',
        venueArea: 'Zone A — Holding Area',
        displayOrder: 1,
      },
      {
        eventId: marathon.id,
        title: 'Dynamic Warm-Up & Pace Briefing',
        description: 'Guided mobility session led by Apex Physio coaches.',
        sessionDate: marathon.startDate,
        startTime: '05:45 AM',
        endTime: '06:05 AM',
        venueArea: 'Main Start Gantry',
        displayOrder: 2,
      },
      {
        eventId: marathon.id,
        title: '21.1 km Flag-Off & Medal Ceremony',
        description: 'Wave flag-off followed by post-race awards at 09:00 AM.',
        sessionDate: marathon.startDate,
        startTime: '06:15 AM',
        endTime: '09:30 AM',
        venueArea: 'Riverfront Promenade Loop',
        displayOrder: 3,
      },
    ],
  });

  // Associate sponsors with published events
  const eventSponsorPairs = [
    { event: marathon, sponsor: sponsorMap['veloce-sports'], tier: 'Title Partner', amount: '150000.00' },
    { event: marathon, sponsor: sponsorMap['hydrapulse-nutrition'], tier: 'Hydration Partner', amount: '75000.00' },
    { event: marathon, sponsor: sponsorMap['apex-physio'], tier: 'Medical Partner', amount: '60000.00' },
    { event: eventMap['pune-premier-t20'], sponsor: sponsorMap['veloce-sports'], tier: 'Kit Partner', amount: '90000.00' },
    { event: eventMap['balewadi-7s-football'], sponsor: sponsorMap['hydrapulse-nutrition'], tier: 'Hydration Partner', amount: '45000.00' },
  ];

  for (const link of eventSponsorPairs) {
    await prisma.eventSponsor.upsert({
      where: {
        eventId_sponsorId: {
          eventId: link.event.id,
          sponsorId: link.sponsor.id,
        },
      },
      update: { tier: link.tier, amount: link.amount },
      create: {
        eventId: link.event.id,
        sponsorId: link.sponsor.id,
        tier: link.tier,
        amount: link.amount,
      },
    });
  }

  // Seed Gallery Albums & Media
  const albumsData = [
    {
      title: 'Bengaluru Badminton Masters Highlights',
      slug: 'bengaluru-badminton-masters-highlights',
      eventId: eventMap['bengaluru-badminton-masters'].id,
      description: 'Championship finals, rally moments, and podium awards at Koramangala Arena.',
      coverImageUrl: '/media/badminton.svg',
      displayOrder: 1,
      media: [
        {
          title: 'Center Court Singles Final',
          caption: 'Championship match under arena floodlights.',
          imageUrl: '/media/badminton.svg',
          tags: ['badminton', 'finals', 'bengaluru'],
          displayOrder: 1,
        },
        {
          title: 'Physio Recovery & Athlete Zone',
          caption: 'Post-match stretching & athlete support area.',
          imageUrl: '/media/athletics.svg',
          tags: ['recovery', 'support'],
          displayOrder: 2,
        },
      ],
    },
    {
      title: 'Riverfront Athletics & Turf Previews',
      slug: 'riverfront-athletics-turf-previews',
      eventId: marathon.id,
      description: 'Course inspection, volunteer briefings, and past turf highlights.',
      coverImageUrl: '/media/athletics.svg',
      displayOrder: 2,
      media: [
        {
          title: 'Sabarmati Promenade Route',
          caption: 'Early morning course marker inspection.',
          imageUrl: '/media/athletics.svg',
          tags: ['marathon', 'ahmedabad'],
          displayOrder: 1,
        },
        {
          title: 'Turf Floodlight Action',
          caption: 'Evening cricket & football league pitch setup.',
          imageUrl: '/media/football.svg',
          tags: ['football', 'turf'],
          displayOrder: 2,
        },
        {
          title: 'Matchday Cricket Pavilion',
          caption: 'Crease markings and umpire briefing before toss.',
          imageUrl: '/media/cricket.svg',
          tags: ['cricket', 't20'],
          displayOrder: 3,
        },
      ],
    },
  ];

  for (const alb of albumsData) {
    const { media, ...albumFields } = alb;
    const savedAlbum = await prisma.galleryAlbum.upsert({
      where: { slug: albumFields.slug },
      update: albumFields,
      create: albumFields,
    });
    await prisma.galleryMedia.deleteMany({ where: { albumId: savedAlbum.id } });
    await prisma.galleryMedia.createMany({
      data: media.map((m) => ({
        albumId: savedAlbum.id,
        eventId: albumFields.eventId,
        ...m,
      })),
    });
  }

  // Seed Blogs (2 Published + 1 Draft)
  const blogsData = [
    {
      title: 'Preparing Safely for Your First 21.1 km Half Marathon',
      slug: 'preparing-safely-for-first-half-marathon',
      excerpt:
        'A practical 6-week pacing, hydration, and pre-race sleep guide for amateur road runners joining KhelSetu events.',
      content:
        'Running your first half marathon is all about steady pacing and smart recovery rather than chasing speed in week one.\n\n1. Build Aerobic Mileage Gradually: Keep weekend long runs conversational and never jump weekly distance by more than 10%.\n2. Practice Hydration Strategy: Test electrolyte intake during long training runs so race-day aid stations feel familiar.\n3. Pre-Race Readiness: Collect your RFID BIB at least 24 hours prior, keep emergency contact details updated in your Participant profile, and arrive 45 minutes before flag-off for warm-up and bag drop.',
      featuredImageUrl: '/media/athletics.svg',
      tags: ['Marathon', 'Training', 'Safety'],
      status: 'Published',
      publishedAt: new Date(now.getTime() - 6 * dayMs),
    },
    {
      title: 'How Organizers Run Smooth Multi-Turf Weekend Tournaments',
      slug: 'how-organizers-run-smooth-tournaments',
      excerpt:
        'From capacity caps and volunteer gate shifts to digital QR check-in and transparent schedules.',
      content:
        'Coordinating 16 to 24 amateur cricket or football teams across one weekend requires disciplined scheduling and clear communication.\n\nUsing structured event schedules, clear eligibility checklists, and dedicated volunteer checkpoints minimizes fixture delays. Organizers on KhelSetu publish transparent rules, venue facilities, and cancellation policies upfront so every squad arrives ready to play.',
      featuredImageUrl: '/media/football.svg',
      tags: ['Organizers', 'Operations', 'Cricket'],
      status: 'Published',
      publishedAt: new Date(now.getTime() - 2 * dayMs),
    },
    {
      title: 'Internal Draft Blog Post (Unpublished)',
      slug: 'internal-draft-blog-post',
      excerpt: 'Must not show on public blogs.',
      content: 'Draft content.',
      status: 'Draft',
    },
  ];

  for (const post of blogsData) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: post,
      create: { authorId: admin.id, ...post },
    });
  }

  // Seed Platform & Event FAQs
  await prisma.faq.deleteMany({});
  await prisma.faq.createMany({
    data: [
      {
        category: 'Registration',
        question: 'Do I need an account to browse public sports events?',
        answer:
          'No. Visitors can browse, search, filter, and inspect all published events, venues, schedules, blogs, gallery, and sponsors without signing in. Creating a Participant account is only required when registering for an event.',
        displayOrder: 1,
      },
      {
        category: 'Registration',
        question: 'How do Individual vs Team registrations work?',
        answer:
          'Individual events (such as road runs or singles badminton) register a single participant, whereas Team events (such as T20 Cricket or 7-a-Side Football) capture team squad rosters during registration.',
        displayOrder: 2,
      },
      {
        category: 'Payments & Refunds',
        question: 'Where can I check an event’s cancellation and refund terms?',
        answer:
          'Every published event displays its specific cancellation and refund policy on the Event Details page, alongside platform-wide refund standards on the Cancellation & Refund Policy page.',
        displayOrder: 3,
      },
      {
        category: 'Organizers & Volunteers',
        question: 'How can sports clubs or volunteers join KhelSetu?',
        answer:
          'Select Organizer or Volunteer during registration. Organizers can submit events for platform approval, while Volunteers can track assigned event shifts and check-in desks.',
        displayOrder: 4,
      },
      {
        eventId: marathon.id,
        category: 'Event Specific',
        question: 'Is RFID chip timing included for the Sabarmati Half Marathon?',
        answer:
          'Yes. Every confirmed participant receives an RFID timing BIB during expo pickup, generating official split and finish timings.',
        displayOrder: 1,
      },
      {
        eventId: marathon.id,
        category: 'Event Specific',
        question: 'Are bag drop and medical support available on-site?',
        answer:
          'Yes. Supervised bag drop counters open at 05:00 AM near Zone A, and Apex Physio medical crews patrol the 21.1 km loop.',
        displayOrder: 2,
      },
    ],
  });

  // Seed Approved Public Testimonials
  await prisma.feedback.deleteMany({});
  await prisma.feedback.createMany({
    data: [
      {
        eventId: eventMap['bengaluru-badminton-masters'].id,
        userId: usersByKey.participant.id,
        authorName: 'Rohan Patel',
        authorRoleLabel: 'Participant · Badminton Singles',
        rating: 5,
        comment:
          'Schedule timings, court assignments, and check-in support were spot-on from warm-up through finals.',
        isPublic: true,
        isApproved: true,
      },
      {
        eventId: eventMap['pune-premier-t20'].id,
        authorName: 'Ananya Kulkarni',
        authorRoleLabel: 'Team Captain · Deccan Strikers',
        rating: 5,
        comment:
          'Clear squad eligibility rules, transparent fee breakdown, and fast communication with event coordinators.',
        isPublic: true,
        isApproved: true,
      },
      {
        eventId: marathon.id,
        userId: usersByKey.volunteer.id,
        authorName: 'Kavya Nair',
        authorRoleLabel: 'Lead Volunteer · Check-in Desk',
        rating: 5,
        comment:
          'Clear shift briefings and smooth participant flow made morning gate check-ins effortless.',
        isPublic: true,
        isApproved: true,
      },
      {
        eventId: eventMap['riverfront-community-5k'].id,
        authorName: 'Vikram Joshi',
        authorRoleLabel: 'Participant · 5K Run',
        rating: 4,
        comment:
          'Great morning route, though additional baggage counters near Gate 2 would help.',
        isPublic: true,
        isApproved: false,
      },
    ],
  });

  // Event approval history + budgets
  await prisma.eventApproval.deleteMany({});
  await prisma.eventApproval.createMany({
    data: [
      {
        eventId: marathon.id,
        reviewerId: admin.id,
        previousStatus: 'Pending',
        decision: 'Approved',
        remarks: 'Safety clearances, route permissions, and Apex Physio medical stations verified.',
      },
      {
        eventId: eventMap['pune-premier-t20'].id,
        reviewerId: admin.id,
        previousStatus: 'Pending',
        decision: 'Approved',
        remarks: 'Turf booking and panel umpire roster verified.',
      },
      {
        eventId: eventMap['internal-pending-draft'].id,
        previousStatus: 'Draft',
        decision: 'Pending',
        remarks: 'Submitted by organizer for floodlight safety inspection.',
      },
    ],
  });

  const budgetSeed = [
    { event: marathon, targetBudget: '450000.00', estimatedRevenue: '550000.00', actualExpenses: '215000.00' },
    { event: eventMap['pune-premier-t20'], targetBudget: '180000.00', estimatedRevenue: '240000.00', actualExpenses: '95000.00' },
    { event: eventMap['balewadi-7s-football'], targetBudget: '110000.00', estimatedRevenue: '145000.00', actualExpenses: '42000.00' },
  ];

  for (const b of budgetSeed) {
    await prisma.eventBudget.upsert({
      where: { eventId: b.event.id },
      update: {
        targetBudget: b.targetBudget,
        estimatedRevenue: b.estimatedRevenue,
        actualExpenses: b.actualExpenses,
      },
      create: {
        eventId: b.event.id,
        targetBudget: b.targetBudget,
        estimatedRevenue: b.estimatedRevenue,
        actualExpenses: b.actualExpenses,
      },
    });
  }

  // Sample Registrations & Payments for Admin Dashboard KPIs
  const reg1 = await prisma.registration.upsert({
    where: { registrationCode: 'KS-2027-MTH-0001' },
    update: {},
    create: {
      eventId: marathon.id,
      participantId: usersByKey.participant.id,
      registrationCode: 'KS-2027-MTH-0001',
      status: 'Confirmed',
      attendanceStatus: 'NotCheckedIn',
      bibNumber: 'HM-1042',
      feeAmount: '839.00',
    },
  });

  const reg2 = await prisma.registration.upsert({
    where: { registrationCode: 'KS-2027-5KR-0002' },
    update: {},
    create: {
      eventId: eventMap['riverfront-community-5k'].id,
      participantId: usersByKey.participant.id,
      registrationCode: 'KS-2027-5KR-0002',
      status: 'Confirmed',
      attendanceStatus: 'NotCheckedIn',
      bibNumber: '5K-201',
      feeAmount: '0.00',
    },
  });

  const reg3 = await prisma.registration.upsert({
    where: { registrationCode: 'KS-2026-BAD-0003' },
    update: {},
    create: {
      eventId: eventMap['bengaluru-badminton-masters'].id,
      participantId: usersByKey.participant.id,
      registrationCode: 'KS-2026-BAD-0003',
      status: 'Confirmed',
      attendanceStatus: 'CheckedIn',
      bibNumber: 'BM-088',
      feeAmount: '680.00',
    },
  });

  const existingPayments = await prisma.payment.count();
  if (existingPayments === 0) {
    const paid1 = await prisma.payment.create({
      data: {
        registrationId: reg1.id,
        eventId: marathon.id,
        userId: usersByKey.participant.id,
        amount: '839.00',
        status: 'Success',
        gatewayOrderId: 'order_ks_demo_001',
        gatewayPaymentId: 'pay_ks_demo_001',
        paidAt: new Date(now.getTime() - 4 * dayMs),
      },
    });
    await prisma.payment.create({
      data: {
        registrationId: reg3.id,
        eventId: eventMap['bengaluru-badminton-masters'].id,
        userId: usersByKey.participant.id,
        amount: '680.00',
        status: 'Success',
        gatewayOrderId: 'order_ks_demo_002',
        gatewayPaymentId: 'pay_ks_demo_002',
        paidAt: new Date(now.getTime() - 28 * dayMs),
      },
    });
    await prisma.payment.create({
      data: {
        registrationId: reg2.id,
        eventId: eventMap['pune-premier-t20'].id,
        userId: usersByKey.participant.id,
        amount: '3650.00',
        status: 'Pending',
        gatewayOrderId: 'order_ks_demo_003',
      },
    });
    await prisma.refundRequest.create({
      data: {
        paymentId: paid1.id,
        eventId: marathon.id,
        userId: usersByKey.participant.id,
        amount: '400.00',
        reason: 'Partial category downgrade request',
        status: 'Requested',
      },
    });
  }

  // Platform Settings, Certificate Templates & Notification Templates
  await prisma.platformSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: {
      key: 'default',
      platformName: 'KhelSetu',
      tagline: 'Sports Event Management Platform',
      supportEmail: 'support@khelsetu.in',
      supportPhone: '+91 79 4000 1234',
      address: 'Navrangpura Sports Hub, Ahmedabad, Gujarat 380009',
      emailSenderName: 'KhelSetu Events',
      emailSenderAddress: 'noreply@khelsetu.in',
      paymentGatewayMode: 'test',
      defaultPlatformFeePercent: '5.00',
    },
  });

  await prisma.certificateTemplate.upsert({
    where: { name: 'Standard Finisher & Participation' },
    update: {},
    create: {
      name: 'Standard Finisher & Participation',
      type: 'Participation',
      titleText: 'Certificate of Participation',
      bodyTemplate: 'Awarded to {{participantName}} for completing {{eventTitle}} on {{eventDate}}.',
      signatureName: 'Aarav Mehta',
      signatureTitle: 'Director, KhelSetu',
      isDefault: true,
    },
  });

  await prisma.notificationTemplate.upsert({
    where: { code: 'EVENT_APPROVED' },
    update: {},
    create: {
      code: 'EVENT_APPROVED',
      name: 'Event Approval Notification',
      channel: 'Email',
      subject: 'Your event "{{eventTitle}}" has been approved',
      bodyTemplate: 'Hello {{organizerName}}, your event is now approved and ready for publication.',
    },
  });

  // Volunteer Profile & Assignments & Tasks for Phase 9 Volunteer Management
  await prisma.volunteerProfile.upsert({
    where: { userId: usersByKey.volunteer.id },
    update: {
      skills: 'QR Gate Operations, BIB Distribution, Crowd Management, First Aid',
      experienceSummary: '3 years supporting Sabarmati Half Marathon & State Badminton Opens',
      preferredSports: ['Athletics', 'Badminton', 'Cycling'],
      availability: 'Weekends & Early Mornings',
      preferredShifts: '05:00 AM - 12:00 PM',
      preferredRole: 'Check-In & Gate Operations',
      tshirtSize: 'L',
      emergencyContactName: 'Kiran Patel',
      emergencyContactPhone: '+919876543299',
    },
    create: {
      userId: usersByKey.volunteer.id,
      skills: 'QR Gate Operations, BIB Distribution, Crowd Management, First Aid',
      experienceSummary: '3 years supporting Sabarmati Half Marathon & State Badminton Opens',
      preferredSports: ['Athletics', 'Badminton', 'Cycling'],
      availability: 'Weekends & Early Mornings',
      preferredShifts: '05:00 AM - 12:00 PM',
      preferredRole: 'Check-In & Gate Operations',
      tshirtSize: 'L',
      emergencyContactName: 'Kiran Patel',
      emergencyContactPhone: '+919876543299',
    },
  });

  const seededVolAssign = await prisma.volunteerAssignment.upsert({
    where: {
      eventId_volunteerId: {
        eventId: marathon.id,
        volunteerId: usersByKey.volunteer.id,
      },
    },
    update: {
      department: 'Check-In & Kit Expo',
      roleTitle: 'Gate Check-In Coordinator',
      shiftTime: '05:00 AM - 09:30 AM',
      reportingTime: new Date(marathon.startDate.getTime() - 60 * 60 * 1000),
      reportingLocation: 'Zone A Pavilion — Gate 1 Reporting Desk',
      source: 'Assigned',
      status: 'Assigned',
    },
    create: {
      eventId: marathon.id,
      volunteerId: usersByKey.volunteer.id,
      department: 'Check-In & Kit Expo',
      roleTitle: 'Gate Check-In Coordinator',
      shiftTime: '05:00 AM - 09:30 AM',
      reportingTime: new Date(marathon.startDate.getTime() - 60 * 60 * 1000),
      reportingLocation: 'Zone A Pavilion — Gate 1 Reporting Desk',
      source: 'Assigned',
      status: 'Assigned',
      notes: 'Lead morning RFID BIB scanning lane A.',
    },
  });

  const existingVolTasks = await prisma.volunteerTask.count({
    where: { assignmentId: seededVolAssign.id },
  });
  if (existingVolTasks === 0) {
    await prisma.volunteerTask.createMany({
      data: [
        {
          assignmentId: seededVolAssign.id,
          eventId: marathon.id,
          assignedById: organizer.id,
          title: 'Registration Desk & Participant Verification',
          category: 'Registration Desk',
          description: 'Verify runner photo IDs and QR entry tokens at Lane A.',
          location: 'Zone A Pavilion Gate 1',
          dueTime: '05:15 AM - 07:00 AM',
          status: 'Assigned',
        },
        {
          assignmentId: seededVolAssign.id,
          eventId: marathon.id,
          assignedById: organizer.id,
          title: 'BIB Distribution Counter Support',
          category: 'BIB Distribution',
          description: 'Distribute pre-assigned BIB packets and safety pins.',
          location: 'Expo Desk B',
          dueTime: '05:30 AM - 08:00 AM',
          status: 'Accepted',
        },
      ],
    });
  }

  const existingAnnouncements = await prisma.eventAnnouncement.count({
    where: { eventId: marathon.id },
  });
  if (existingAnnouncements === 0) {
    await prisma.eventAnnouncement.create({
      data: {
        eventId: marathon.id,
        authorId: organizer.id,
        title: 'BIB Expo Timing Confirmation',
        message: 'Collect your RFID timing BIB one day before race morning at Zone A Pavilion.',
        audience: 'All',
      },
    });
  }

  // Participant sports interests, QR passes, team, result & certificate seeds
  await prisma.participantProfile.update({
    where: { userId: usersByKey.participant.id },
    data: {
      sportsInterests: ['Athletics', 'Badminton', 'Cricket'],
      preferredCity: 'Ahmedabad',
      verificationStatus: 'Verified',
    },
  });

  // Phase 8 BIB config, checkpoints, QR token hashes, and initial attendance/BIB logs
  await prisma.event.update({
    where: { id: marathon.id },
    data: {
      bibConfigJson: {
        prefix: 'HM',
        separator: '-',
        padding: 4,
        startNumber: 1001,
        groupBy: 'category',
        groupRules: [
          { matchValue: '21.1 km Half Marathon', prefix: 'HM', startNumber: 1001 },
          { matchValue: '10 km Run', prefix: '10K', startNumber: 2001 },
        ],
      },
      checkpointsJson: ['Kit Expo', 'Main Entry', 'Start Line Corral', 'Finish Line'],
    },
  });

  const qrHashMth = crypto.createHash('sha256').update('KS-SEED-MTH-0001').digest('hex');
  const qrHash5kr = crypto.createHash('sha256').update('KS-SEED-5KR-0002').digest('hex');
  const qrHashBad = crypto.createHash('sha256').update('KS-SEED-BAD-0003').digest('hex');

  await prisma.registration.updateMany({
    where: { registrationCode: 'KS-2027-MTH-0001', qrTokenHash: null },
    data: { qrTokenPreview: 'KS-QR-MTH-1042-PASS', qrTokenHash: qrHashMth },
  });
  await prisma.registration.updateMany({
    where: { registrationCode: 'KS-2027-5KR-0002', qrTokenHash: null },
    data: { qrTokenPreview: 'KS-QR-5KR-0201-PASS', qrTokenHash: qrHash5kr },
  });
  await prisma.registration.updateMany({
    where: { registrationCode: 'KS-2026-BAD-0003', qrTokenHash: null },
    data: { qrTokenPreview: 'KS-QR-BAD-0088-PASS', qrTokenHash: qrHashBad },
  });

  const existingBibHist = await prisma.bibAllocationHistory.count();
  if (existingBibHist === 0) {
    await prisma.bibAllocationHistory.createMany({
      data: [
        {
          eventId: marathon.id,
          registrationId: reg1.id,
          actorId: organizer.id,
          previousBib: null,
          newBib: 'HM-1042',
          allocationMode: 'Manual',
          groupLabel: '21.1 km Half Marathon',
          remarks: 'Initial elite seeded BIB allocation.',
        },
        {
          eventId: eventMap['riverfront-community-5k'].id,
          registrationId: reg2.id,
          actorId: organizer.id,
          previousBib: null,
          newBib: '5K-201',
          allocationMode: 'Bulk',
          groupLabel: 'Community 5K',
          remarks: 'Bulk community 5K BIB run.',
        },
      ],
    });
  }

  const existingAttLogs = await prisma.attendanceLog.count();
  if (existingAttLogs === 0) {
    await prisma.attendanceLog.create({
      data: {
        eventId: eventMap['bengaluru-badminton-masters'].id,
        registrationId: reg3.id,
        scannedById: usersByKey.volunteer.id,
        checkpointName: 'Main Entry',
        actionType: 'QRScan',
        previousStatus: 'NotCheckedIn',
        newStatus: 'CheckedIn',
        isOverride: false,
        deviceInfo: 'KhelSetu Court Gate Scanner #1',
        remarks: 'Verified QR check-in for seeded completed match.',
      },
    });
  }

  const badmintonEvent = eventMap['bengaluru-badminton-masters'];
  await prisma.eventResult.upsert({
    where: {
      eventId_participantId: {
        eventId: badmintonEvent.id,
        participantId: usersByKey.participant.id,
      },
    },
    update: {},
    create: {
      eventId: badmintonEvent.id,
      participantId: usersByKey.participant.id,
      rank: 3,
      scoreOrTime: 'Semifinalist · 21-18, 19-21, 21-16',
      medal: 'Bronze',
      remarks: 'Open Singles Men Division',
    },
  });

  await prisma.certificate.upsert({
    where: { certificateNo: 'CERT-KS-2026-BAD-0088' },
    update: {
      recipientName: 'Rohan Patel',
      achievementText: 'Semifinalist · Bronze (21-18, 19-21, 21-16)',
      categoryLabel: 'Open Singles Men',
      status: 'Active',
    },
    create: {
      certificateNo: 'CERT-KS-2026-BAD-0088',
      verificationCode: 'VRF-BAD-2026-8812',
      eventId: badmintonEvent.id,
      participantId: usersByKey.participant.id,
      type: 'Merit',
      recipientName: 'Rohan Patel',
      achievementText: 'Semifinalist · Bronze (21-18, 19-21, 21-16)',
      categoryLabel: 'Open Singles Men',
      status: 'Active',
    },
  });

  const cricketEvent = eventMap['pune-premier-t20'];
  const team = await prisma.eventTeam.upsert({
    where: {
      eventId_teamName: {
        eventId: cricketEvent.id,
        teamName: 'Surat Strikers XI',
      },
    },
    update: {},
    create: {
      eventId: cricketEvent.id,
      captainId: usersByKey.participant.id,
      teamName: 'Surat Strikers XI',
      status: 'Draft',
    },
  });

  await prisma.teamMember.upsert({
    where: {
      eventId_userId: {
        eventId: cricketEvent.id,
        userId: usersByKey.participant.id,
      },
    },
    update: {},
    create: {
      teamId: team.id,
      eventId: cricketEvent.id,
      userId: usersByKey.participant.id,
      roleLabel: 'Captain',
    },
  });

  // Section 7: Waitlist flag, custom registration fields & registration history
  await prisma.event.update({
    where: { id: eventMap['riverfront-community-5k'].id },
    data: { waitlistEnabled: true },
  });

  const regFields = [
    {
      eventId: marathon.id,
      label: 'T-Shirt Size',
      fieldKey: 'tshirt_size',
      fieldType: 'select',
      options: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      isRequired: true,
      displayOrder: 1,
    },
    {
      eventId: marathon.id,
      label: 'Estimated Finish Time',
      fieldKey: 'estimated_finish',
      fieldType: 'text',
      options: [],
      isRequired: false,
      displayOrder: 2,
    },
  ];
  for (const rf of regFields) {
    await prisma.registrationField.upsert({
      where: { eventId_fieldKey: { eventId: rf.eventId, fieldKey: rf.fieldKey } },
      update: rf,
      create: rf,
    });
  }

  const existingHist = await prisma.registrationStatusHistory.count({
    where: { registrationId: reg1.id },
  });
  if (existingHist === 0) {
    await prisma.registrationStatusHistory.createMany({
      data: [
        {
          registrationId: reg1.id,
          changedById: usersByKey.participant.id,
          previousStatus: 'Pending',
          newStatus: 'Confirmed',
          remarks: 'Initial registration & Razorpay order verified.',
        },
        {
          registrationId: reg2.id,
          changedById: usersByKey.participant.id,
          newStatus: 'Confirmed',
          remarks: 'Free community event confirmed.',
        },
      ],
    });
  }

  // Phase 10: Venue Metadata, Emergency Contacts, Operations Checklist & Sample Tournament Bracket
  await prisma.venue.updateMany({
    where: { city: 'Ahmedabad' },
    data: {
      contactPerson: 'Suresh Desai (Ground Superintendent)',
      contactPhone: '+919825011223',
      capacity: 2500,
      courtIdentifiers: ['Zone A Pavilion', 'Gate 1 Holding Area', 'Sabarmati North Track'],
      bookingStatus: 'Booked',
      instructions: 'Athletes report 60 minutes prior at Zone A Pavilion with QR Pass & Photo ID.',
    },
  });

  await prisma.event.update({
    where: { id: marathon.id },
    data: {
      emergencyContactsJson: [
        { role: 'Medical & Ambulance', name: 'Apollo Field Medic Desk', phone: '+919825099108' },
        { role: 'Race Director', name: 'Rohan Mehta', phone: '+919876543211' },
      ],
    },
  });

  const existingChecklist = await prisma.eventChecklistItem.count({
    where: { eventId: marathon.id },
  });
  if (existingChecklist === 0) {
    await prisma.eventChecklistItem.createMany({
      data: [
        { eventId: marathon.id, title: 'Venue booked and permissions confirmed', category: 'Venue', isCompleted: true, displayOrder: 1 },
        { eventId: marathon.id, title: 'Medical / first-aid arrangements checked', category: 'Safety', isCompleted: true, displayOrder: 2 },
        { eventId: marathon.id, title: 'Equipment arranged and inspected', category: 'Equipment', isCompleted: false, displayOrder: 3 },
        { eventId: marathon.id, title: 'Officials and volunteers assigned', category: 'Staffing', isCompleted: true, displayOrder: 4 },
        { eventId: marathon.id, title: 'Participant verification and BIB desk prepared', category: 'Check-In', isCompleted: true, displayOrder: 5 },
      ],
    });
  }

  const existingRounds = await prisma.tournamentRound.count({
    where: { eventId: cricketEvent.id },
  });
  if (existingRounds === 0) {
    await prisma.event.update({
      where: { id: cricketEvent.id },
      data: { tournamentFormat: 'Knockout' },
    });
    const rSemi = await prisma.tournamentRound.create({
      data: {
        eventId: cricketEvent.id,
        name: 'Semi-Finals',
        roundNumber: 1,
        format: 'Knockout',
      },
    });
    const rFinal = await prisma.tournamentRound.create({
      data: {
        eventId: cricketEvent.id,
        name: 'Grand Final',
        roundNumber: 2,
        format: 'Knockout',
      },
    });
    const finalMatch = await prisma.tournamentMatch.create({
      data: {
        eventId: cricketEvent.id,
        roundId: rFinal.id,
        matchNumber: 1,
        venueArea: 'Turf Pitch 1',
        competitorALabel: 'TBD',
        competitorBLabel: 'TBD',
      },
    });
    await prisma.tournamentMatch.createMany({
      data: [
        {
          eventId: cricketEvent.id,
          roundId: rSemi.id,
          matchNumber: 1,
          venueArea: 'Turf Pitch 1',
          competitorALabel: 'Ahmedabad Strikers',
          competitorBLabel: 'Surat Royals',
          status: 'Completed',
          scoreA: 78,
          scoreB: 64,
          winnerSlot: 'A',
          winnerLabel: 'Ahmedabad Strikers',
          nextMatchId: finalMatch.id,
          nextMatchSlot: 'A',
        },
        {
          eventId: cricketEvent.id,
          roundId: rSemi.id,
          matchNumber: 2,
          venueArea: 'Turf Pitch 2',
          competitorALabel: 'Vadodara Titans',
          competitorBLabel: 'Rajkot Warriors',
          status: 'Scheduled',
          nextMatchId: finalMatch.id,
          nextMatchSlot: 'B',
        },
      ],
    });
    await prisma.tournamentMatch.update({
      where: { id: finalMatch.id },
      data: { competitorALabel: 'Ahmedabad Strikers' },
    });
  }

  // Phase 13: Relational Event Expenses for seeded Marathon
  const existingExpCount = await prisma.eventExpense.count();
  if (existingExpCount === 0) {
    const marathonBudget = await prisma.eventBudget.findUnique({ where: { eventId: marathon.id } });
    await prisma.eventExpense.createMany({
      data: [
        {
          eventId: marathon.id,
          budgetId: marathonBudget?.id || null,
          createdById: organizer.id,
          category: 'Venue',
          title: 'Riverfront Stadium & Route Barricade Permit',
          vendorName: 'Ahmedabad Municipal Arena Trust',
          quantity: 1,
          estimatedCost: '80000.00',
          actualCost: '85000.00',
          paymentStatus: 'Paid',
          remarks: 'Permit + safety cones cleared',
        },
        {
          eventId: marathon.id,
          budgetId: marathonBudget?.id || null,
          createdById: organizer.id,
          category: 'Technology',
          title: 'RFID Bib Timing Mats & Clock Rentals',
          vendorName: 'PaceTrack Timing Systems',
          quantity: 2,
          estimatedCost: '65000.00',
          actualCost: '65000.00',
          paymentStatus: 'Approved',
          remarks: 'Start/finish + 10K split mat',
        },
        {
          eventId: marathon.id,
          budgetId: marathonBudget?.id || null,
          createdById: organizer.id,
          category: 'Awards',
          title: 'Finisher Medals, Trophies & Foil Certificates',
          vendorName: 'KhelCraft Trophies',
          quantity: 500,
          estimatedCost: '40000.00',
          actualCost: '38000.00',
          paymentStatus: 'Paid',
        },
        {
          eventId: marathon.id,
          budgetId: marathonBudget?.id || null,
          createdById: organizer.id,
          category: 'Medical',
          title: 'On-route Ambulances & First Aid Booths',
          vendorName: 'CarePulse EMS',
          quantity: 3,
          estimatedCost: '25000.00',
          actualCost: '27000.00',
          paymentStatus: 'Planned',
        },
      ],
    });
  }

  // Phase 14: Seed initial in-app notifications if empty
  const existingNotifCount = await prisma.notification.count();
  if (existingNotifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: usersByKey.participant.id,
          eventId: marathon.id,
          actorId: organizer.id,
          triggerType: 'RegistrationConfirmed',
          title: `BIB HM-1042 Assigned for ${marathon.title}`,
          message: 'Your QR pass and BIB allocation are active on your Participant Dashboard.',
          linkUrl: '/participant',
          isRead: false,
          emailStatus: 'Delivered',
        },
        {
          userId: usersByKey.organizer.id,
          eventId: marathon.id,
          actorId: usersByKey.admin.id,
          triggerType: 'EventDecision',
          title: `Event Approved & Published: ${marathon.title}`,
          message: 'Your flagship event is approved and open for registrations.',
          linkUrl: `/organizer/events/${marathon.id}/manage`,
          isRead: false,
          emailStatus: 'Delivered',
        },
        {
          userId: usersByKey.volunteer.id,
          eventId: marathon.id,
          actorId: organizer.id,
          triggerType: 'VolunteerAssigned',
          title: `Shift Confirmed: ${marathon.title}`,
          message: 'Report at Riverfront Main Gate A at 04:45 AM for Check-In Support.',
          linkUrl: '/volunteer',
          isRead: false,
          emailStatus: 'Delivered',
        },
      ],
    });
  }
}

async function seed() {
  const roleMap = await seedRoles();
  const { categoryMap, subcategoryMap } = await seedCategories();
  const usersByKey = await seedDemoUsers(roleMap);
  const venueMap = await seedVenues();
  await seedPublicEventsAndContent({
    usersByKey,
    categoryMap,
    subcategoryMap,
    venueMap,
  });
  console.log('KhelSetu Phase 1 (Sections 1-7) seed completed.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

