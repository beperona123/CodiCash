import { useEffect, useState } from "react";
import { Header } from "../components/common/Header";
import { DangerZone } from "../components/settings/DangerZone";
import { Notifications } from "../components/settings/Notifications";
import { Profile } from "../components/settings/Profile";
import { Security } from "../components/settings/Security";
import { ProfileConfigsType } from "../types/types";
import api from "../api/axios-client.ts";
import { ToastContainer } from "react-toastify";
import { useDemoStatus } from "../hooks/useDemoStatus";
export function SettingsPage() {
  const [profileData, setProfileData] = useState<ProfileConfigsType | null>(null);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true);
  const { demoMode } = useDemoStatus();
  useEffect(() => {
    const controller = new AbortController();
    async function loadProfile() {
      try {
        setLoadingProfile(true);

        // pegar token do localStorage (ou altere para onde seu login salva o token)
        const token = localStorage.getItem("accessToken") || null;

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await api.get("/users/read_profile", {
          headers,
          withCredentials: true,
        });

        if (!res.data) throw new Error(`HTTP ${res.status}`);
        const data = await res.data;
        console.log("Dados do perfil:", data);
        setProfileData(data);
      } catch (err: any) {
        if (err.name !== "AbortError") console.error("Erro ao carregar perfil:", err);
      } finally {
        setLoadingProfile(false);
      }
    }

    loadProfile();
    return () => controller.abort();
  }, []);

  return (
    <div className="flex-1 overflow-auto relative z-10 bg-gray-900">
      <Header title="Configurações" showTimeRange={false} />

      <main className="max-w-4xl mx-auto py-6 px-4 lg:px-8">
        {demoMode && (
          <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-950/40 p-4 text-sm text-amber-100">
            <strong>Conta protegida no modo demonstração:</strong> alterações de perfil, senha,
            2FA, notificações, vínculo com Discord e exclusão de conta ficam bloqueadas para manter
            o ambiente acessível a todos os visitantes. Use as telas de <strong>Vendas</strong> e{" "}
            <strong>Despesas</strong> para testar criação, edição e exclusão livremente.
          </div>
        )}
        <Profile {...((profileData ?? {}) as any)} isLoading={loadingProfile} />
        <Notifications {...((profileData ?? {}) as any)} isLoading={loadingProfile} />
        <Security {...((profileData ?? {}) as any)} isLoading={loadingProfile} />
        <DangerZone />
      </main>
      <ToastContainer />
    </div>
  );
}
