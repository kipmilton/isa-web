import { Check, X } from 'lucide-react';

interface PasswordRequirement {
  label: string;
  met: boolean;
}

interface PasswordStrengthChecklistProps {
  password: string;
}

export const PasswordStrengthChecklist = ({ password }: PasswordStrengthChecklistProps) => {
  const requirements: PasswordRequirement[] = [
    {
      label: 'At least one UPPERCASE letter',
      met: /[A-Z]/.test(password),
    },
    {
      label: 'At least one lowercase letter',
      met: /[a-z]/.test(password),
    },
    {
      label: 'At least one NUMBER (0-9)',
      met: /[0-9]/.test(password),
    },
    {
      label: '8+ characters total',
      met: password.length >= 8,
    },
    {
      label: 'Only letters, numbers, and @$!%*?& symbols',
      met: /^[a-zA-Z0-9@$!%*?&]*$/.test(password),
    },
  ];

  const allMet = requirements.every(req => req.met);

  return (
    <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
      <p className="text-xs font-semibold text-gray-700 mb-2">Password Requirements:</p>
      <div className="space-y-2">
        {requirements.map((req, idx) => (
          <div key={idx} className="flex items-center gap-2">
            {req.met ? (
              <Check size={16} className="text-green-600 flex-shrink-0" />
            ) : (
              <X size={16} className="text-gray-300 flex-shrink-0" />
            )}
            <span className={`text-xs ${req.met ? 'text-gray-700' : 'text-gray-500'}`}>
              {req.label}
            </span>
          </div>
        ))}
      </div>
      {allMet && (
        <div className="mt-3 pt-2 border-t border-gray-200">
          <p className="text-xs font-semibold text-green-600">✓ Password is strong!</p>
        </div>
      )}
    </div>
  );
};
