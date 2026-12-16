import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { ConfirmDeleteModal } from "../common/ConfirmDeleteModal";
import api from "../../api/axios-client.ts";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { DEMO_DISABLED_MESSAGE, useDemoStatus } from "../../hooks/useDemoStatus";
export const DangerZone = () => {
  const navigate = useNavigate();
  const { demoMode } = useDemoStatus();

  const deleteAccount = async () => {
    if (demoMode) return;
    try {
      const token = localStorage.getItem("accessToken") || null;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const response = await api.delete("/users/delete_current_user", {
        headers,
        withCredentials: true,
      });
      if (!response.data) {
        console.log("Data");
      } else {
        toast.success("Conta deletada com sucesso!", {
          onClose: () => {
            localStorage.removeItem("accessToken");
            navigate("/signin");
          },
        });
      }
    } catch (error: any) {
      console.log("error: " + error);
    }
  };

  return (
    <motion.div
      className="bg-red-900 bg-opacity-50 backdrop-filter backdrop-blur-lg shadow-lg rounded-xl p-6 border border-red-700 mb-8"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <div className="flex items-center mb-4">
        <Trash2 className="text-red-400 mr-3" size={24} />
        <h2 className="text-xl font-semibold text-gray-100">Área de risco</h2>
      </div>
      <p className="text-gray-300 mb-4">
        Deletar sua conta significa que todos os seus dados serão perdidos permanentemente.
      </p>
      <ConfirmDeleteModal
        disabled={demoMode}
        disabledReason={DEMO_DISABLED_MESSAGE}
        onConfirm={() => {
          deleteAccount();
        }}
        title="Tem certeza que quer deletar sua conta? "
        text="Essa operação não pode ser desfeita"
      >
        <span
          className={`inline-block rounded bg-red-600 px-4 py-2 font-bold text-white transition duration-200 ${
            demoMode ? "cursor-not-allowed" : "cursor-pointer hover:bg-red-700"
          }`}
        >
          Deletar Conta
        </span>
      </ConfirmDeleteModal>
      {demoMode && <p className="mt-2 text-xs text-amber-300/80">{DEMO_DISABLED_MESSAGE}</p>}
    </motion.div>
  );
};
