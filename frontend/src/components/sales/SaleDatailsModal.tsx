import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { X } from "lucide-react";
import { Sales } from "@/types/types";

interface SaleDetailsModalProps {
  sale: Sales | null;
  isOpen: boolean;
  onClose: () => void;
}

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export const SaleDetailsModal = ({ sale, isOpen, onClose }: SaleDetailsModalProps) => {
  if (!sale) return null;

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/50 transition-opacity data-closed:opacity-0 data-enter:duration-200 data-enter:ease-out data-leave:duration-150 data-leave:ease-in"
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <DialogPanel
          transition
          className="relative w-full max-w-lg max-h-[500px] overflow-y-auto rounded-lg border border-gray-700 bg-gray-800 p-6 text-gray-100 shadow-lg transition-all data-closed:scale-95 data-closed:opacity-0 data-enter:duration-200 data-enter:ease-out data-leave:duration-150 data-leave:ease-in"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute top-4 right-4 cursor-pointer rounded-xs text-gray-400 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <X aria-hidden="true" className="size-4" />
          </button>

          <div className="mb-4 flex flex-col gap-2 text-center sm:text-left">
            <DialogTitle className="text-lg font-semibold leading-none">
              Detalhes da Venda
            </DialogTitle>
            <Description className="text-sm text-gray-400">
              Informações completas da venda selecionada.
            </Description>
          </div>

          <div className="space-y-4">
            <p>
              <strong>Data:</strong> {dateFormatter.format(new Date(sale.created_at))}
            </p>
            <p>
              <strong>Cliente:</strong> {sale.client_name}
            </p>
            <p>
              <strong>E-mail:</strong> {sale.client_email}
            </p>
            <p>
              <strong>Telefone:</strong> {sale.client_phone}
            </p>
            <p>
              <strong>CPF:</strong> {sale.cpf}
            </p>
            <p>
              <strong>Curso:</strong> {sale.course}
            </p>
            <p>
              <strong>Tipo do Curso:</strong>{" "}
              {sale.course_type.charAt(0).toUpperCase() + sale.course_type.slice(1)}
            </p>
            <p>
              <strong>Valor Bruto:</strong> {currencyFormatter.format(sale.course_value)}
            </p>
            <p>
              <strong>Desconto:</strong> {currencyFormatter.format(sale.discount_value)}
            </p>
            <p>
              <strong>Taxas:</strong> {currencyFormatter.format(sale.taxes_value)}
            </p>
            <p>
              <strong>Comissões:</strong> {currencyFormatter.format(sale.commission_value)}
            </p>
            <p>
              <strong>Taxas de Cartão:</strong> {currencyFormatter.format(sale.card_fee_value)}
            </p>
            <p>
              <strong>Valor Final:</strong> {currencyFormatter.format(sale.total_value)}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 cursor-pointer rounded-md bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
            >
              Fechar
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
