import bcrypt from "bcrypt";
import { subMonths } from "date-fns";
import { prisma } from "../lib/prisma";
import { ENV } from "../config/env";
import { createTestSaleFunction } from "../functions/sales/create-test-sale-function";
import { createTestExpenseFunction } from "../functions/expenses/create-test-expense-function";

export interface DemoResetResult {
  userId: string;
  salesCount: number;
  expensesCount: number;
  lastResetAt: string;
  wasReset: boolean;
}

const DEMO_SEED_MONTHS = 24;

let lastResetTimestamp: number | null = null;
let pendingResetPromise: Promise<DemoResetResult> | null = null;

const BLOCKED_DEMO_ENDPOINTS: Array<{ method: string; path: string }> = [
  { method: "POST", path: "/users/create_user" },
  { method: "DELETE", path: "/users/delete_current_user" },
  { method: "PATCH", path: "/users/update_profile" },
  { method: "PATCH", path: "/users/update_password" },
  { method: "PATCH", path: "/users/update_two_factor_auth" },
  { method: "PATCH", path: "/users/update_email_notification" },
  { method: "PATCH", path: "/users/update_discord_notification" },
  { method: "PATCH", path: "/users/reset_password" },
  { method: "POST", path: "/auth/verify_email" },
  { method: "GET", path: "/auth/discord/link" },
  { method: "POST", path: "/auth/discord/unlink" },
  { method: "GET", path: "/auth/discord/callback" },
  { method: "GET", path: "/auth/discord/redirect-automatico" },
];

export function isDemoBlockedRequest(method: string, rawUrl: string): boolean {
  const normalizedMethod = method.toUpperCase();
  const pathname = rawUrl.split("?")[0]?.replace(/\/+$/, "") || "/";

  return BLOCKED_DEMO_ENDPOINTS.some(
    (entry) => entry.method === normalizedMethod && entry.path === pathname,
  );
}

export function getLastDemoResetAt(): string | null {
  return lastResetTimestamp ? new Date(lastResetTimestamp).toISOString() : null;
}

async function ensureDemoAdminUser() {
  const passwordHash = await bcrypt.hash(ENV.DEMO_ADMIN_PASSWORD, 10);

  return prisma.user.upsert({
    where: { email: ENV.DEMO_ADMIN_EMAIL },
    update: {
      name: "Admin Demo (CodiCash)",
      password_hash: passwordHash,
      two_factor_enabled: false,
      notification_email_enabled: false,
      notification_discord_enabled: false,
    },
    create: {
      name: "Admin Demo (CodiCash)",
      email: ENV.DEMO_ADMIN_EMAIL,
      telephone: "11999990000",
      password_hash: passwordHash,
      two_factor_enabled: false,
      notification_email_enabled: false,
      notification_discord_enabled: false,
    },
    select: {
      id: true,
      email: true,
      name: true,
    },
  });
}

async function performDemoReset(): Promise<DemoResetResult> {
  const demoUser = await ensureDemoAdminUser();

  await prisma.$transaction([
    prisma.sale.deleteMany({ where: { created_by: demoUser.id } }),
    prisma.expense.deleteMany({ where: { created_by: demoUser.id } }),
    prisma.twoFactorRequest.deleteMany({ where: { userId: demoUser.id } }),
    prisma.authState.deleteMany({ where: { userId: demoUser.id } }),
  ]);

  const salesToCreate = [];
  const expensesToCreate = [];

  for (let i = 0; i < DEMO_SEED_MONTHS; i++) {
    const date = subMonths(new Date(), i);
    salesToCreate.push(await createTestSaleFunction(demoUser.id, date));
    expensesToCreate.push(await createTestExpenseFunction(demoUser.id, date));
  }

  await prisma.sale.createMany({ data: salesToCreate });
  await prisma.expense.createMany({ data: expensesToCreate });

  lastResetTimestamp = Date.now();

  return {
    userId: demoUser.id,
    salesCount: salesToCreate.length,
    expensesCount: expensesToCreate.length,
    lastResetAt: new Date(lastResetTimestamp).toISOString(),
    wasReset: true,
  };
}

export async function ensureDemoDataReady(options?: {
  forceReset?: boolean;
  ttlHours?: number;
}): Promise<DemoResetResult> {
  const forceReset = options?.forceReset ?? false;
  const ttlMs = (options?.ttlHours ?? ENV.DEMO_RESET_TTL_HOURS) * 60 * 60 * 1000;

  // Reaproveita o reset em andamento para evitar dois seeds simultâneos
  if (pendingResetPromise) {
    return pendingResetPromise;
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: ENV.DEMO_ADMIN_EMAIL },
    select: { id: true },
  });

  if (!forceReset && existingUser) {
    const [salesCount, expensesCount] = await Promise.all([
      prisma.sale.count({ where: { created_by: existingUser.id } }),
      prisma.expense.count({ where: { created_by: existingUser.id } }),
    ]);

    const isTtlExpired =
      lastResetTimestamp !== null && Date.now() - lastResetTimestamp >= ttlMs;

    if (salesCount > 0 && expensesCount > 0 && !isTtlExpired) {
      if (lastResetTimestamp === null) {
        lastResetTimestamp = Date.now();
      }
      return {
        userId: existingUser.id,
        salesCount,
        expensesCount,
        lastResetAt: new Date(lastResetTimestamp).toISOString(),
        wasReset: false,
      };
    }
  }

  pendingResetPromise = performDemoReset().finally(() => {
    pendingResetPromise = null;
  });

  return pendingResetPromise;
}
