import { Formik, Form, Field } from "formik";
import * as Yup from "yup";
import { Eye, EyeClosed, User, Lock } from "lucide-react";
import api from "../../api/axios-client.ts";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { DEMO_DISABLED_MESSAGE, useDemoStatus } from "../../hooks/useDemoStatus";

const validationSchema = Yup.object().shape({
  email: Yup.string().email("E-mail inválido").required("O email é obrigatório"),
  password: Yup.string()
    .min(4, "A senha deve ter pelo menos 6 caracteres")
    .required("A senha é obrigatória"),
});

export const LoginForm = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [isDemoLoggingIn, setIsDemoLoggingIn] = useState(false);
  const navigate = useNavigate();
  const { demoMode, demoCredentials } = useDemoStatus();

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleSubmitLogin = async (values: { email: string; password: string }) => {
    try {
      const response = await api.post(
        "/login",
        {
          email: values.email,
          password: values.password,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      console.log(response.data);

      if (response.data.tempToken) {
        localStorage.setItem("tempToken", response.data.tempToken);
        toast.success("Autenticação de dois fatores necessária!", {
          onClose: () => navigate("/twofactor"),
        });
      } else {
        localStorage.setItem("accessToken", response.data.accessToken);
        toast.success("Login concluído com sucesso!", {
          onClose: () => navigate("/"),
        });
      }
    } catch (error: any) {
      console.error("Erro ao fazer login", error);

      if (error.response) {
        // Erros vindos do backend
        toast.error(error.response.data.message || "Erro no servidor!");
      } else {
        // Erros de rede, CORS, servidor fora do ar, etc
        toast.error("Falha na conexão com o servidor!");
      }
    }
  };

  return (
    <div className="w-full">
      <Formik
        initialValues={{ email: "", password: "" }}
        validationSchema={validationSchema}
        onSubmit={handleSubmitLogin}
      >
        {({ errors, touched }) => (
          <Form className="w-full space-y-3.5 rounded-xl border border-gray-800/80 bg-gray-950/95 px-5 py-5 shadow-xl sm:px-7 sm:py-6">
            <div>
              <h2 className="mb-4 text-center text-xl font-bold text-[#da974e] sm:mb-5 sm:text-2xl">
                Login
              </h2>

              <div className="relative">
                <div className="relative">
                  <Field
                    id="login-email"
                    type="email"
                    name="email"
                    placeholder=""
                    className={`peer w-full rounded-md border bg-transparent py-2.5 pl-10 pr-4 focus:outline-none ${
                      errors.email && touched.email ? "border-red-500" : "border-gray-100"
                    }`}
                  />

                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-gray-300">
                    <User size={18} />
                  </div>

                  <label
                    htmlFor="login-email"
                    className={`absolute -top-2.5 left-4 bg-gray-950 px-1 text-sm font-medium transition-all duration-200 ease-in-out ${
                      errors.email && touched.email ? "text-red-500" : "text-gray-100"
                    }`}
                  >
                    E-mail
                  </label>
                </div>
                {errors.email && touched.email && (
                  <div className="mt-1 text-sm text-red-500">{errors.email}</div>
                )}
              </div>

              <div className="relative mt-4">
                <div className="relative">
                  <Field
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder=" "
                    className={`peer w-full rounded-md border bg-transparent py-2.5 pl-10 pr-11 focus:outline-none ${
                      errors.password && touched.password ? "border-red-500" : "border-gray-100"
                    }`}
                  />

                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-gray-300">
                    <Lock size={18} />
                  </div>

                  <label
                    htmlFor="login-password"
                    className={`absolute -top-2.5 left-4 bg-gray-950 px-1 text-sm font-medium transition-all duration-200 ease-in-out ${
                      errors.password && touched.password ? "text-red-500" : "text-gray-100"
                    }`}
                  >
                    Senha
                  </label>
                  <button
                    type="button"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-gray-300 hover:text-white"
                    onClick={togglePasswordVisibility}
                  >
                    {showPassword ? <Eye size={18} /> : <EyeClosed size={18} />}
                  </button>
                </div>
                {errors.password && touched.password && (
                  <div className="mt-1 text-sm text-red-500">{errors.password}</div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                disabled={demoMode}
                title={demoMode ? DEMO_DISABLED_MESSAGE : undefined}
                onClick={() => {
                  if (!demoMode) navigate("/forgotpassword");
                }}
                className="cursor-pointer text-sm transition hover:text-gray-400 disabled:cursor-not-allowed disabled:text-gray-500 disabled:opacity-60 disabled:hover:text-gray-500"
              >
                Esqueceu a senha?
              </button>
            </div>

            <button
              type="submit"
              className="mt-2 w-full cursor-pointer rounded-md bg-[#429f8d] py-2.5 font-medium text-white transition duration-200 hover:bg-[#33746f]"
            >
              Entrar
            </button>

            {demoMode && demoCredentials && (
              <div className="mt-3 space-y-2.5 rounded-lg border border-gray-800 bg-gray-900/90 p-3.5 text-xs text-gray-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#da974e]">Acesso de demonstração</span>
                  <span className="text-[11px] text-gray-400">Dados fictícios</span>
                </div>
                <dl className="space-y-1.5 text-gray-400">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <dt className="shrink-0">E-mail:</dt>
                    <dd className="min-w-0 font-mono text-gray-100 break-all">
                      {demoCredentials.email}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <dt className="shrink-0">Senha:</dt>
                    <dd className="min-w-0 font-mono text-gray-100 break-all">
                      {demoCredentials.password}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  disabled={isDemoLoggingIn}
                  onClick={async () => {
                    setIsDemoLoggingIn(true);
                    await handleSubmitLogin(demoCredentials);
                    setIsDemoLoggingIn(false);
                  }}
                  className="w-full cursor-pointer whitespace-normal rounded-md bg-[#da974e] px-3 py-2.5 text-center text-sm font-semibold leading-snug text-gray-950 transition hover:bg-[#c8863f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#da974e]/70 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isDemoLoggingIn ? "Entrando..." : "Entrar com conta de demonstração"}
                </button>
              </div>
            )}

            <div className="space-y-1.5 pt-1 text-center text-sm">
              <p className="text-gray-300">
                Ainda não possui uma conta?{" "}
                <button
                  type="button"
                  disabled={demoMode}
                  title={demoMode ? DEMO_DISABLED_MESSAGE : undefined}
                  onClick={() => {
                    if (!demoMode) navigate("/signup");
                  }}
                  className="cursor-pointer text-[#da974e] underline disabled:cursor-not-allowed disabled:text-gray-500 disabled:no-underline disabled:opacity-60"
                >
                  Clique aqui
                </button>
              </p>
              {demoMode && (
                <p className="text-xs text-gray-400">
                  {DEMO_DISABLED_MESSAGE} Cadastro e recuperação de senha ficam desativados.
                </p>
              )}
            </div>
          </Form>
        )}
      </Formik>
      <ToastContainer />
    </div>
  );
};
