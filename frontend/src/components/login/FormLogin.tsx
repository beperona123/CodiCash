import { Formik, Form, Field } from "formik";
import * as Yup from "yup";
import { Eye, EyeClosed, User, Lock, Sparkles } from "lucide-react";
import api from "../../api/axios-client.ts";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useDemoStatus } from "../../hooks/useDemoStatus";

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
    <div className="p-[20px]">
      <Formik
        initialValues={{ email: "", password: "" }}
        validationSchema={validationSchema}
        onSubmit={handleSubmitLogin}
      >
        {({ errors, touched }) => (
          <Form className="min-w-full max-w-md space-y-4 rounded-lg bg-gray-950 px-15 py-5">
            <div>
              <h2 className="text-[#da974e] mb-10 text-2xl font-bold text-center">Login</h2>

              <div className="relative">
                <div className="relative">
                  <Field
                    type="email"
                    name="email"
                    placeholder=""
                    className={`peer w-full py-3 px-10 border rounded-md bg-transparent focus:outline-none ${
                      errors.email && touched.email ? "border-red-500" : "border-gray-100"
                    }`}
                  />

                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center cursor-pointer">
                    <User />
                  </div>

                  <label
                    htmlFor="password"
                    className={`absolute left-4 -top-2 text-sm font-medium transition-all duration-200 ease-in-out
                      ${errors.password && touched.password ? "text-red-500" : "text-gray-100"}
                         bg-gray-950 px-1
                    `}
                  >
                    E-mail
                  </label>
                </div>
                {errors.email && touched.email && (
                  <div className="text-red-500 text-sm mt-1">{errors.email}</div>
                )}
              </div>

              <div className="relative mt-6">
                <div className="relative">
                  <Field
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder=" "
                    className={`peer w-full py-3 px-10 border rounded-md bg-transparent focus:outline-none ${
                      errors.password && touched.password ? "border-red-500" : "border-gray-100"
                    }`}
                  />

                  <div className="absolute inset-y-0 left-0 pl-2 flex items-center cursor-pointer">
                    <Lock />
                  </div>

                  <label
                    htmlFor="password"
                    className={`absolute left-4 -top-2 text-sm font-medium transition-all duration-200 ease-in-out
                    ${errors.password && touched.password ? "text-red-500" : "text-gray-100"}
                     bg-gray-950 px-1
                    `}
                  >
                    Senha
                  </label>
                  <div
                    className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer"
                    onClick={togglePasswordVisibility}
                  >
                    {showPassword ? <Eye /> : <EyeClosed />}
                  </div>
                </div>
                {errors.password && touched.password && (
                  <div className="text-red-500 text-sm mt-1">{errors.password}</div>
                )}
              </div>
            </div>

            {!demoMode && (
              <div className="flex justify-end items-center">
                <button
                  type="button"
                  onClick={() => navigate("/forgotpassword")}
                  className="text-sm cursor-pointer hover:text-gray-400"
                >
                  Esqueceu a senha?
                </button>
              </div>
            )}

            <button
              type="submit"
              className="w-full cursor-pointer py-2 mt-3 bg-[#429f8d] hover:bg-[#33746f] text-white rounded-md transition duration-200"
            >
              Entrar
            </button>

            {demoMode && demoCredentials && (
              <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-100 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Sparkles size={14} />
                  <span>Ambiente de Demonstração</span>
                </div>
                <p className="text-gray-300">
                  E-mail: <code className="text-amber-200">{demoCredentials.email}</code>
                  <br />
                  Senha: <code className="text-amber-200">{demoCredentials.password}</code>
                </p>
                <button
                  type="button"
                  disabled={isDemoLoggingIn}
                  onClick={async () => {
                    setIsDemoLoggingIn(true);
                    await handleSubmitLogin(demoCredentials);
                    setIsDemoLoggingIn(false);
                  }}
                  className="w-full cursor-pointer rounded-md bg-[#da974e] py-2 text-sm font-semibold text-gray-950 transition hover:bg-[#c8863f] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isDemoLoggingIn ? "Entrando na demo..." : "Entrar como Admin Demo (1 clique)"}
                </button>
              </div>
            )}

            {demoMode ? (
              <p className="text-center text-xs text-gray-400">
                Cadastro de novas contas e alteração de senha ficam desabilitados na demonstração.
              </p>
            ) : (
              <p>
                Ainda não possui uma conta?{" "}
                <span
                  className="text-[#da974e] cursor-pointer underline"
                  onClick={() => navigate("/signup")}
                >
                  Clique aqui
                </span>
              </p>
            )}
          </Form>
        )}
      </Formik>
      <ToastContainer />
    </div>
  );
};
