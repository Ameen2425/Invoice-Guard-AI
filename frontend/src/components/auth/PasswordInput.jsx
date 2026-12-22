import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  required = true,
  minLength,
  rightSlot = null,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      {(label || rightSlot) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={id} className="block text-xs font-semibold text-[#172B4D]">
              {label} {required && <span className="text-[#F04438]">*</span>}
            </label>
          )}
          {rightSlot}
        </div>
      )}
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="h-11 w-full rounded-xl border border-[#E6EAF0] bg-white pr-11 pl-3.5 text-sm text-[#172B4D] placeholder:text-[#667085]/60 focus:border-[#4169E1] focus:ring-2 focus:ring-[#4169E1]/15 focus:outline-none"
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#667085] hover:bg-[#F7F9FC] hover:text-[#172B4D]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
