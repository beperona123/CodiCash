import { LoginForm } from "@/components/login/FormLogin";
import signinImg from "../assets/Hero.png";
import codicash from "../assets/Logo Codi Cash.svg";

export function Login() {
  return (
    <div className="relative z-10 h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col items-center justify-center gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:flex-row lg:gap-12 xl:gap-20">
        <img
          src={signinImg}
          alt=""
          className="hidden w-[44%] max-w-xl object-contain xl:block"
        />

        <div className="flex w-full max-w-md flex-col items-center justify-center gap-4 sm:gap-5">
          <div className="flex w-full items-center justify-center">
            <img
              src={codicash}
              alt="Logo CodiCash"
              className="mx-auto h-28 w-auto max-w-full object-contain sm:h-40 lg:h-48"
            />
          </div>

          <LoginForm />
        </div>
      </div>
    </div>
  );
}
