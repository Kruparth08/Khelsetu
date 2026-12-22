import prisma from '../src/config/prisma.js';
import { runPhase16Tests } from './phase16_ai_intelligence.test.mjs';
import { runPhase17Tests } from './phase17_functional_security.test.mjs';

try {
  await runPhase16Tests();
  await runPhase17Tests();
  console.log('ALL_KHELSETU_TEST_SUITES_PASSED');
} finally {
  await prisma.$disconnect();
}
