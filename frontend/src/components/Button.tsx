import { ButtonHTMLAttributes, forwardRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'ghost';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, variant = 'primary', isLoading, icon, className = '', disabled, ...props }, ref) => {
    const baseClass = variant === 'primary'
      ? 'btn-cosmic'
      : variant === 'outline'
        ? 'btn-cosmic-outline'
        : 'px-4 py-2.5 text-white hover:bg-white/5 rounded-md transition-all';

    return (
      <motion.button
        ref={ref}
        className={`${baseClass} ${className} flex items-center justify-center gap-2 space-grotesk`}
        disabled={disabled || isLoading}
        whileTap={{ scale: 0.98 }}
        {...(props as any)}
      >
        {isLoading ? (
          <>
            <Loader2 className="animate-spin" size={16} />
            <span>Loading...</span>
          </>
        ) : (
          <>
            {icon && <span>{icon}</span>}
            {children}
          </>
        )}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';

