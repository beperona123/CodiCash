import { useEffect, useState } from "react";
import { SettingSection } from "./SettingSection";
import { Bell } from "lucide-react";
import { ToggleSwitch } from "./ToggleSwitch";
import { ProfileConfigsType } from "../../types/types";
import api from "../../api/axios-client.ts";
import discordIcon from "../../assets/Discord-Symbol-Blurple.png";
import { DEMO_DISABLED_MESSAGE, useDemoStatus } from "../../hooks/useDemoStatus";
export const Notifications = ({
  user,
  isLoading,
}: {
  user: ProfileConfigsType;
  isLoading: boolean;
}) => {
  const [notifications, setNotifications] = useState({
    email: user?.notification_email_enabled ?? false,
    discord: user?.notification_discord_enabled ?? false,
  });
  const [isDiscordConnected, setIsDiscordConnected] = useState<boolean>(false);
  const { demoMode } = useDemoStatus();

  useEffect(() => {
    if (!user) return;
    setNotifications({
      email: user.notification_email_enabled ?? false,
      discord: user.notification_discord_enabled ?? false,
    });
  }, [user]);

  async function linkDiscordAccount() {
    if (demoMode) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.error("Access token não encontrado no localStorage");
        return;
      }

      const response = await api.get("/auth/discord/link", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.authDiscordURL) {
        console.log("Olhe a resposta do servidor:", response.data);
        window.location.href = response.data.authDiscordURL;
      } else {
        console.error("URL de redirecionamento não recebida");
      }
    } catch (error) {
      console.error("Erro ao vincular conta do discord:", error);
    }
  }

  async function unlinkDiscordAccount() {
    if (demoMode) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.error("Access token não encontrado no localStorage");
        return;
      }

      const response = await api.post(
        "/auth/discord/unlink",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      console.log(response.data);
      updateDiscordLinkState();
    } catch (error) {
      console.error("Erro ao desvincular conta do discord:", error);
    }
  }

  async function updateDiscordNotificationSettings() {
    if (demoMode) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.error("Access token não encontrado no localStorage");
        return;
      }

      const response = await api.patch(
        "/users/update_discord_notification",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.status === 200) {
        setNotifications({ ...notifications, discord: !notifications.discord });
        console.log(
          "Configurações de notificação por discord atualizadas com sucesso:",
          response.data,
        );
      }
      console.log("Olhe a resposta do servidor:", response.data);
    } catch (error) {
      console.error("Erro ao atualizar configurações de notificação por SMS:", error);
    }
  }

  async function updateEmailNotificationSettings() {
    if (demoMode) return;
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.error("Access token não encontrado no localStorage");
        return;
      }

      const response = await api.patch(
        "/users/update_email_notification",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.status === 200) {
        setNotifications({ ...notifications, email: !notifications.email });
        console.log(
          "Configurações de notificação por email atualizadas com sucesso:",
          response.data,
        );
      }
      console.log("Erro, olhe a resposta do servidor:", response.data);
    } catch (error) {
      console.error("Erro ao atualizar configurações de notificação por email:", error);
    }
  }

  async function updateDiscordLinkState() {
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.error("Access token não encontrado no localStorage");
        return;
      }

      const response = await api.get("/auth/get_discord_linked", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const isLinked = response.data?.isDiscordLinked;

      if (typeof isLinked !== "boolean") {
        console.log("A resposta do servidor não contém 'isDiscordLinked' como booleano.");
        setIsDiscordConnected(false);
        return;
      }

      console.log("IsDiscordConnected (Valor Booleano):", isLinked);

      setIsDiscordConnected(isLinked);
    } catch (error) {
      console.error("Erro ao verificar status de link do Discord:", error);
      setIsDiscordConnected(false);
    }
  }

  useEffect(() => {
    if (!isLoading && user) {
      updateDiscordLinkState();
    }
  }, [isLoading, user]);

  if (isLoading || !user) {
    return <div>Carregando...</div>;
  }

  return (
    <SettingSection icon={Bell} title="Notificações">
      <ToggleSwitch
        label="Notificações por email"
        isOn={notifications.email}
        onToggle={() => updateEmailNotificationSettings()}
        disabled={demoMode}
        disabledReason={DEMO_DISABLED_MESSAGE}
      />
      {isDiscordConnected ? (
        <div className="w-full">
          <ToggleSwitch
            label="Notificações por Discord"
            isOn={notifications.discord}
            onToggle={() => updateDiscordNotificationSettings()}
            disabled={demoMode}
            disabledReason={DEMO_DISABLED_MESSAGE}
          />
          <button
            type="button"
            disabled={demoMode}
            title={demoMode ? DEMO_DISABLED_MESSAGE : undefined}
            onClick={unlinkDiscordAccount}
            className="flex flex-col lg:flex-row gap-[10px] w-[100%] lg:w-[42%] justify-start items-center bg-red-900 px-[20px] py-[15px] rounded-xl cursor-pointer hover:bg-gray-600 transition-colors duration-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-red-900"
          >
            <span className="text-left ">Desvincule sua conta do Discord</span>
            <img className="h-[24px] lg:h-[30px]  right-[6%]" src={discordIcon}></img>
          </button>
          {demoMode && <p className="mt-2 text-xs text-amber-300/80">{DEMO_DISABLED_MESSAGE}</p>}
        </div>
      ) : (
        <div className="w-full ">
          <h2 className="text-gray-300 mb-[20px]">Notificações por Discord</h2>
          <button
            type="button"
            disabled={demoMode}
            title={demoMode ? DEMO_DISABLED_MESSAGE : undefined}
            onClick={linkDiscordAccount}
            className="gap-[10px] flex flex-col lg:flex-row w-[100%] lg:w-[38%] justify-start items-center bg-gray-900 px-[20px] py-[15px] rounded-xl cursor-pointer hover:bg-gray-600 transition-colors duration-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-gray-900"
          >
            <span className="max-w-[80%]">Vincule sua conta do Discord</span>
            <img className="h-[24px] lg:h-[30px]" src={discordIcon}></img>
          </button>
          {demoMode && <p className="mt-2 text-xs text-amber-300/80">{DEMO_DISABLED_MESSAGE}</p>}
        </div>
      )}
    </SettingSection>
  );
};
