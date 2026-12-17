import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

export const TOAST_AUTO_CLOSE_MS = 2000;

// --demo-banner-height vem do DemoBanner; sem a faixa vale 0 e o toast fica no topo
export const AppToaster = () => (
  <ToastContainer
    position="top-right"
    autoClose={TOAST_AUTO_CLOSE_MS}
    newestOnTop
    closeOnClick
    pauseOnFocusLoss={false}
    pauseOnHover
    draggable
    theme="dark"
    style={{ zIndex: 9999, top: "calc(var(--demo-banner-height, 0px) + max(1rem, env(safe-area-inset-top)))" }}
  />
);
