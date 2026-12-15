import { createApp } from "./app";
import { ENV } from "./config/env";
import { cleanExpiredTokens } from "./jobs/clean-expired-tokens";
import { sendOverviewEmailtoAllUsers } from "./functions/notifications/send-overview-email-to-all-users-function";
import { sendDiscordNotificationToAllUsersFunction } from "./functions/notifications/send-discord-notification-to-all-users-function";
import { ensureDemoDataReady } from "./services/demo-service";
import cron from "node-cron";

const InitServer = async () => {
  const app = await createApp();
  try {
    if (ENV.DEMO_MODE) {
      await ensureDemoDataReady().catch((err) => {
        app.log.warn(err, "Falha ao executar seed inicial do modo demo no boot");
      });
    } else {
      await import("./config/auto-seed");
    }

    await app.listen({ port: ENV.PORT, host: ENV.HOST });
    console.log(
      `Server inicializado em ${ENV.HOST}:${ENV.PORT} (mode=${ENV.DEMO_MODE ? "demo" : "standard"}, crons=${ENV.ENABLE_CRON_JOBS})`,
    );
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

InitServer();

if (ENV.ENABLE_CRON_JOBS) {
  cron.schedule("* * * * *", async () => {
    console.log("🧹 Limpando tokens expirados...");
    await cleanExpiredTokens();
  });

  cron.schedule("0 8 1 * *", async () => {
    console.log("✉ Enviando Emails de Overview...");
    await sendOverviewEmailtoAllUsers();
  });

  cron.schedule("0 8 1 * *", async () => {
    console.log("🤖 Enviando Mensagens do Discord de Overview...");
    await sendDiscordNotificationToAllUsersFunction();
  });
} else {
  console.log("⏸️ Cron jobs internos desativados (ENABLE_CRON_JOBS=false) para suporte serverless.");
}
