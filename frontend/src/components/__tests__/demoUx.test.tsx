import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { DemoStatus } from "../../hooks/useDemoStatus";
import type { ProfileConfigsType } from "../../types/types";

let mockDemoStatus: DemoStatus = { demoMode: false };

vi.mock("../../hooks/useDemoStatus", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../hooks/useDemoStatus")>();
  return {
    ...actual,
    useDemoStatus: () => mockDemoStatus,
  };
});

import { Login } from "../../pages/LoginPage";
import { DemoBanner } from "../common/DemoBanner";
import { LoginForm } from "../login/FormLogin";
import { SignUpForm } from "../sign-up/FormSignUp";
import { ForgotPasswordForm } from "../forgot-password/FormForgotPassword";
import { ResetPasswordForm } from "../reset-password/FormResetPassword";
import { Profile } from "../settings/Profile";
import { Security } from "../settings/Security";
import { Notifications } from "../settings/Notifications";
import { DangerZone } from "../settings/DangerZone";
import { ToggleSwitch } from "../settings/ToggleSwitch";
import { ConfirmDeleteModal } from "../common/ConfirmDeleteModal";

const DEMO_MESSAGE = "Ação indisponível no modo demonstração.";

const sampleUser: ProfileConfigsType = {
  userId: "user-1",
  name: "Usuário Teste",
  email: "teste@codicash.dev",
  telephone: "11999990000",
  two_factor_enabled: false,
  notification_email_enabled: false,
  notification_discord_enabled: false,
};

function renderWithRouter(ui: React.ReactElement) {
  return renderToStaticMarkup(<MemoryRouter>{ui}</MemoryRouter>);
}

function getButtonTagByText(html: string, label: string): string {
  const buttons = html.match(/<button\b[\s\S]*?<\/button>/gi) ?? [];
  return buttons.find((button) => button.includes(label)) ?? "";
}

function getSwitchTags(html: string): string[] {
  return html.match(/<button\b[^>]*role="switch"[^>]*>/gi) ?? [];
}

describe("Issue #18 — Login responsivo e UX do Modo Demonstração", () => {
  beforeEach(() => {
    mockDemoStatus = { demoMode: false };
  });

  describe("Tela de Login responsiva (LoginPage e FormLogin)", () => {
    it("evita overflow/clipping em telas pequenas e corrige label de e-mail", () => {
      const html = renderWithRouter(<Login />);

      expect(html).toContain("overflow-y-auto");
      expect(html).toContain("overflow-x-hidden");
      expect(html).not.toContain("h-[300px]");
      expect(html).not.toContain("px-15");
      expect(html).toContain('for="login-email"');
      expect(html).toContain('id="login-email"');
      expect(html).toContain('for="login-password"');
      expect(html).toContain('id="login-password"');
    });

    it("mantém bloco de acesso rápido Demo responsivo e sem corte quando demoMode=true", () => {
      mockDemoStatus = {
        demoMode: true,
        demoCredentials: { email: "demo@codicash.dev", password: "Demo@1234" },
      };

      const html = renderWithRouter(<LoginForm />);

      expect(html).toContain("Acesso de demonstração");
      expect(html).toContain("demo@codicash.dev");
      expect(html).toContain("break-all");
      expect(html).not.toContain("(1 clique)");
      expect(html).not.toContain("lucide-sparkles");

      const demoLoginButton = getButtonTagByText(html, "Entrar com conta de demonstração");
      expect(demoLoginButton).not.toBe("");
      expect(demoLoginButton).not.toContain("disabled=");
    });

    it("exibe DemoBanner só com o aviso de dados fictícios quando demoMode=true", () => {
      mockDemoStatus = {
        demoMode: true,
        resetIntervalHours: 6,
      };

      const html = renderWithRouter(<DemoBanner />);

      expect(html).toContain("dados fictícios");
      expect(html).not.toContain("Restaurar dados");
      expect(html).not.toContain("6h");
      expect(html).not.toContain("Restauração");
      expect(html).not.toContain("<button");
      expect(html).not.toContain("(Portfólio)");
      expect(html).not.toContain("lucide-sparkles");
    });
  });

  describe("Controles desabilitados com explicação quando demoMode=true", () => {
    beforeEach(() => {
      mockDemoStatus = {
        demoMode: true,
        demoCredentials: { email: "demo@codicash.dev", password: "Demo@1234" },
      };
    });

    it("desabilita recuperação de senha e cadastro na tela de login com tooltip explicativo", () => {
      const html = renderWithRouter(<LoginForm />);

      const forgotBtn = getButtonTagByText(html, "Esqueceu a senha?");
      expect(forgotBtn).toContain('disabled=""');
      expect(forgotBtn).toContain(`title="${DEMO_MESSAGE}"`);

      const signupBtn = getButtonTagByText(html, "Clique aqui");
      expect(signupBtn).toContain('disabled=""');
      expect(signupBtn).toContain(`title="${DEMO_MESSAGE}"`);

      expect(html).toContain(DEMO_MESSAGE);
    });

    it("desabilita envio em SignUpForm, ForgotPasswordForm e ResetPasswordForm com aviso de modo demo", () => {
      const signupHtml = renderWithRouter(<SignUpForm />);
      const signupSubmit = getButtonTagByText(signupHtml, "Criar Conta");
      expect(signupSubmit).toContain('disabled=""');
      expect(signupSubmit).toContain(`title="${DEMO_MESSAGE}"`);
      expect(signupHtml).toContain(DEMO_MESSAGE);

      const forgotHtml = renderWithRouter(<ForgotPasswordForm />);
      const forgotSubmit = getButtonTagByText(forgotHtml, "Enviar Código");
      expect(forgotSubmit).toContain('disabled=""');
      expect(forgotSubmit).toContain(`title="${DEMO_MESSAGE}"`);
      expect(forgotHtml).toContain(DEMO_MESSAGE);

      const resetHtml = renderWithRouter(<ResetPasswordForm />);
      const resetSubmit = getButtonTagByText(resetHtml, "Redefinir Senha");
      expect(resetSubmit).toContain('disabled=""');
      expect(resetSubmit).toContain(`title="${DEMO_MESSAGE}"`);
      expect(resetHtml).toContain(DEMO_MESSAGE);
    });

    it("desabilita edição de perfil, 2FA, alteração de senha, notificações/Discord e exclusão de conta", () => {
      const profileHtml = renderWithRouter(<Profile user={sampleUser} isLoading={false} />);
      const editProfileBtn = getButtonTagByText(profileHtml, "Editar Perfil");
      expect(editProfileBtn).toContain('disabled=""');
      expect(editProfileBtn).toContain(`title="${DEMO_MESSAGE}"`);

      const securityHtml = renderWithRouter(<Security user={sampleUser} isLoading={false} />);
      const securitySwitches = getSwitchTags(securityHtml);
      expect(securitySwitches).toHaveLength(1);
      expect(securitySwitches[0]).toContain('disabled=""');
      expect(securitySwitches[0]).toContain(`title="${DEMO_MESSAGE}"`);
      const changePassBtn = getButtonTagByText(securityHtml, "Alterar Senha");
      expect(changePassBtn).toContain('disabled=""');
      expect(changePassBtn).toContain(`title="${DEMO_MESSAGE}"`);

      const notificationsHtml = renderWithRouter(
        <Notifications user={sampleUser} isLoading={false} />,
      );
      const notificationSwitches = getSwitchTags(notificationsHtml);
      expect(notificationSwitches).toHaveLength(1);
      expect(notificationSwitches[0]).toContain('disabled=""');
      expect(notificationSwitches[0]).toContain(`title="${DEMO_MESSAGE}"`);
      const discordBtn = getButtonTagByText(notificationsHtml, "Vincule sua conta do Discord");
      expect(discordBtn).toContain('disabled=""');
      expect(discordBtn).toContain(`title="${DEMO_MESSAGE}"`);

      const dangerHtml = renderWithRouter(<DangerZone />);
      const deleteBtn = getButtonTagByText(dangerHtml, "Deletar Conta");
      expect(deleteBtn).toContain('disabled=""');
      expect(deleteBtn).toContain(`title="${DEMO_MESSAGE}"`);
    });

    it("ToggleSwitch e ConfirmDeleteModal propagam estado disabled e motivo", () => {
      const toggleHtml = renderToStaticMarkup(
        <ToggleSwitch
          label="Teste"
          isOn={false}
          onToggle={() => {}}
          disabled
          disabledReason={DEMO_MESSAGE}
        />,
      );
      expect(toggleHtml).toContain('disabled=""');
      expect(toggleHtml).toContain(`title="${DEMO_MESSAGE}"`);
      expect(toggleHtml).toContain(DEMO_MESSAGE);

      const modalHtml = renderToStaticMarkup(
        <ConfirmDeleteModal onConfirm={() => {}} disabled disabledReason={DEMO_MESSAGE}>
          <span>Excluir</span>
        </ConfirmDeleteModal>,
      );
      expect(modalHtml).toContain('disabled=""');
      expect(modalHtml).toContain(`title="${DEMO_MESSAGE}"`);
    });
  });

  describe("Regressão zero quando demoMode=false (modo padrão)", () => {
    it("mantém todos os botões e fluxos 100% habilitados sem aviso de modo demo", () => {
      mockDemoStatus = { demoMode: false };

      const loginHtml = renderWithRouter(<LoginForm />);
      expect(loginHtml).not.toContain("Acesso de demonstração");
      expect(loginHtml).not.toContain("Entrar com conta de demonstração");
      expect(loginHtml).not.toContain(DEMO_MESSAGE);
      const forgotBtn = getButtonTagByText(loginHtml, "Esqueceu a senha?");
      expect(forgotBtn).not.toBe("");
      expect(forgotBtn).not.toContain("disabled=");
      const signupLinkBtn = getButtonTagByText(loginHtml, "Clique aqui");
      expect(signupLinkBtn).not.toBe("");
      expect(signupLinkBtn).not.toContain("disabled=");

      const signupHtml = renderWithRouter(<SignUpForm />);
      const signupBtn = getButtonTagByText(signupHtml, "Criar Conta");
      expect(signupBtn).not.toBe("");
      expect(signupBtn).not.toContain("disabled=");
      expect(signupHtml).not.toContain(DEMO_MESSAGE);

      const forgotHtml = renderWithRouter(<ForgotPasswordForm />);
      const forgotSubmit = getButtonTagByText(forgotHtml, "Enviar Código");
      expect(forgotSubmit).not.toBe("");
      expect(forgotSubmit).not.toContain("disabled=");
      expect(forgotHtml).not.toContain(DEMO_MESSAGE);

      const resetHtml = renderWithRouter(<ResetPasswordForm />);
      const resetSubmit = getButtonTagByText(resetHtml, "Redefinir Senha");
      expect(resetSubmit).not.toBe("");
      expect(resetSubmit).not.toContain("disabled=");
      expect(resetHtml).not.toContain(DEMO_MESSAGE);

      const profileHtml = renderWithRouter(<Profile user={sampleUser} isLoading={false} />);
      const editBtn = getButtonTagByText(profileHtml, "Editar Perfil");
      expect(editBtn).not.toBe("");
      expect(editBtn).not.toContain("disabled=");
      expect(profileHtml).not.toContain(DEMO_MESSAGE);

      const securityHtml = renderWithRouter(<Security user={sampleUser} isLoading={false} />);
      expect(getButtonTagByText(securityHtml, "Alterar Senha")).not.toBe("");
      expect(securityHtml).not.toContain("disabled=");
      expect(securityHtml).not.toContain(DEMO_MESSAGE);

      const notificationsHtml = renderWithRouter(
        <Notifications user={sampleUser} isLoading={false} />,
      );
      expect(getButtonTagByText(notificationsHtml, "Vincule sua conta do Discord")).not.toBe("");
      expect(notificationsHtml).not.toContain("disabled=");
      expect(notificationsHtml).not.toContain(DEMO_MESSAGE);

      const dangerHtml = renderWithRouter(<DangerZone />);
      const deleteBtn = getButtonTagByText(dangerHtml, "Deletar Conta");
      expect(deleteBtn).not.toBe("");
      expect(deleteBtn).not.toContain("disabled=");
      expect(dangerHtml).not.toContain(DEMO_MESSAGE);
    });
  });
});
