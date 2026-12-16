interface ToggleSwitchProps {
  label: string;
  isOn: boolean;
  onToggle: () => void;
  disabled?: boolean;
  disabledReason?: string;
}

export const ToggleSwitch = ({
  label,
  isOn,
  onToggle,
  disabled = false,
  disabledReason,
}: ToggleSwitchProps) => {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <span className={disabled ? "text-gray-400" : "text-gray-300"}>{label}</span>
        {disabled && disabledReason && (
          <span className="mt-0.5 block text-xs text-amber-300/80">{disabledReason}</span>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
        } ${isOn ? "bg-[#429f8d]" : "bg-gray-600"}`}
        onClick={() => {
          if (!disabled) onToggle();
        }}
      >
        <span
          className={`inline-block size-4 transform rounded-full bg-white transition-transform ${
            isOn ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
};
