import { LoginForm } from "@/components/login/FormLogin";
import signinImg from "../assets/Hero.png";
import codicash from "../assets/Logo Codi Cash.svg";

export function Login() {
  return (
    <div className="relative z-10 h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="mx-auto flex min-h-full w-full max-w-5xl items-center justify-center px-5 py-6 sm:px-8 sm:py-8">
        <div className="my-auto flex w-full flex-col items-center justify-center gap-6 lg:flex-row lg:gap-12 xl:gap-16">
          <img
            src={signinImg}
            alt=""
            className="hidden w-[42%] max-w-md object-contain lg:block"
          />

          <div className="flex w-full max-w-[420px] flex-col items-center gap-3">
            <div className="flex w-full items-center justify-center">
              <img
                src={codicash}
                alt="Logo CodiCash"
                className="mx-auto h-16 w-auto max-w-full object-contain sm:h-20"
              />
            </div>

            <LoginForm />
          </div>
        </div>
      </div>
    </div>
  );
}
