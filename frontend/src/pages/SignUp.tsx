import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Phone, Apple } from 'lucide-react';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { AuthService } from '@/services/auth.service';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';

export const SignUp = () => {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const setTheme = useThemeStore((state) => state.setTheme);

  // Force dark mode on this page
  useEffect(() => {
    setTheme('dark');
  }, [setTheme]);
  
  const [formData, setFormData] = useState({
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!formData.email && !formData.phone) {
      setError('Please provide either email or phone number');
      return;
    }

    setIsLoading(true);

    try {
      const response = await AuthService.signUp({
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        password: formData.password,
        firstName: formData.firstName || undefined,
        lastName: formData.lastName || undefined,
      });
      
      if (response.data.user && response.data.token) {
        login(response.data.user, response.data.token);
        navigate('/dashboard');
      } else {
        setError('Invalid response from server');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-[600px] relative z-10"
      >
        {/* Logo/Title */}
        <div className="text-center mb-4">
          <motion.h1
            className="text-2xl font-bold text-white mb-1 michroma-regular tracking-wider"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            OLAI
          </motion.h1>
          <p className="text-gray-400 text-xs space-grotesk">AI Orchestration Platform</p>
        </div>

        {/* Sign Up Card */}
        <motion.div
          className="glass-effect rounded-lg p-5 shadow-2xl"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="mb-3">
            <h2 className="text-lg font-semibold text-white mb-0.5 space-grotesk">Create Account</h2>
            <p className="text-gray-400 text-xs space-grotesk">Join OLAI</p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-3 p-2 bg-red-500/10 border border-red-500/20 rounded text-red-400 text-xs space-grotesk"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="First Name"
                type="text"
                placeholder="John"
                icon={<User size={16} />}
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              />

              <Input
                label="Last Name"
                type="text"
                placeholder="Doe"
                icon={<User size={16} />}
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Email"
                type="email"
                placeholder="email@example.com"
                icon={<Mail size={16} />}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />

              <Input
                label="Phone (Optional)"
                type="tel"
                placeholder="+1234567890"
                icon={<Phone size={16} />}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                icon={<Lock size={16} />}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />

              <Input
                label="Confirm Password"
                type="password"
                placeholder="••••••••"
                icon={<Lock size={16} />}
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                required
              />
            </div>

            <Button type="submit" isLoading={isLoading}>
              Create Account
            </Button>

            <div className="relative my-3">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2 bg-black/60 text-gray-500 space-grotesk">Or continue with</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                icon={
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                }
                onClick={() => alert('Google Sign Up coming soon!')}
                className="!px-2"
              >
                <span className="hidden sm:inline">Google</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                icon={<Apple size={16} />}
                onClick={() => alert('Apple Sign Up coming soon!')}
                className="!px-2"
              >
                <span className="hidden sm:inline">Apple</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                icon={<Mail size={16} />}
                onClick={() => alert('Email Sign Up coming soon!')}
                className="!px-2"
              >
                <span className="hidden sm:inline">Email</span>
              </Button>
            </div>
          </form>

          <div className="mt-3 text-center">
            <p className="text-gray-400 text-xs space-grotesk">
              Already have an account?{' '}
              <Link
                to="/signin"
                className="text-white hover:text-gray-300 font-medium transition-colors"
              >
                Sign In
              </Link>
            </p>
          </div>
        </motion.div>

        {/* Footer */}
        <p className="text-center text-gray-600 text-xs mt-3 space-grotesk">
          © 2025 OLAI
        </p>
      </motion.div>
    </div>
  );
};

