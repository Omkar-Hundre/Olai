import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Mail as MailIcon, Lock, Apple, Shield } from 'lucide-react';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { AuthService } from '@/services/auth.service';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';

export const SignIn = () => {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const setTheme = useThemeStore((state) => state.setTheme);

  const [formData, setFormData] = useState({
    emailOrPhone: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [tempUserId, setTempUserId] = useState('');

  // Force dark mode on this page
  useEffect(() => {
    setTheme('dark');
  }, [setTheme]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await AuthService.signIn(formData);

      // Check if 2FA is required
      if (response.data.requires2FA) {
        setRequires2FA(true);
        setTempUserId(response.data.userId || '');
        setIsLoading(false);
        return;
      }

      if (response.data.user && response.data.token) {
        login(response.data.user, response.data.token);
      } else {
        setError('Invalid response from server');
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await AuthService.verify2FALogin({
        userId: tempUserId,
        token: twoFactorCode,
        emailOrPhone: formData.emailOrPhone,
        password: formData.password,
      });

      if (response.data.user && response.data.token) {
        login(response.data.user, response.data.token);
        navigate('/dashboard');
      } else {
        setError('Invalid response from server');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid 2FA code');
    } finally {
      setIsLoading(false);
    }
  };

  // If 2FA is required, show 2FA verification form
  if (requires2FA) {
    return (
      <div className="h-screen flex items-center justify-center p-4 relative overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-[320px] relative z-10"
        >
          {/* Logo/Title */}
          <div className="text-center mb-5">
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

          {/* 2FA Verification Card */}
          <motion.div
            className="glass-effect rounded-lg p-5 shadow-2xl"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div className="mb-4 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-500/10 mb-3">
                <Shield className="w-6 h-6 text-blue-400" />
              </div>
              <h2 className="text-lg font-semibold text-white mb-0.5 space-grotesk">Two-Factor Authentication</h2>
              <p className="text-gray-400 text-xs space-grotesk">Enter the 6-digit code from your authenticator app</p>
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

            <form onSubmit={handleVerify2FA} className="space-y-3">
              <Input
                label="Authentication Code"
                type="text"
                placeholder="000000"
                icon={<Shield size={16} />}
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                maxLength={6}
                className="text-center text-lg tracking-widest"
              />

              <Button type="submit" isLoading={isLoading}>
                Verify & Sign In
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRequires2FA(false);
                  setTwoFactorCode('');
                  setError('');
                }}
              >
                Back to Sign In
              </Button>
            </form>
          </motion.div>

          {/* Footer */}
          <p className="text-center text-gray-600 text-xs mt-3 space-grotesk">
            © 2025 OLAI
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-[320px] relative z-10"
      >
        {/* Logo/Title */}
        <div className="text-center mb-5">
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

        {/* Sign In Card */}
        <motion.div
          className="glass-effect rounded-lg p-5 shadow-2xl"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-white mb-0.5 space-grotesk">Sign In</h2>
            <p className="text-gray-400 text-xs space-grotesk">Welcome back</p>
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
            <Input
              label="Email or Phone"
              type="text"
              placeholder="email@example.com"
              icon={<MailIcon size={16} />}
              value={formData.emailOrPhone}
              onChange={(e) => setFormData({ ...formData, emailOrPhone: e.target.value })}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              icon={<Lock size={16} />}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs text-gray-400 hover:text-white transition-colors space-grotesk"
              >
                Forgot Password?
              </Link>
            </div>

            <Button type="submit" isLoading={isLoading}>
              Sign In
            </Button>

            <button
              type="button"
              onClick={() => {
                login({
                  id: 'demo-user-1',
                  email: 'demo@olai.dev',
                  phone: '919876543210',
                  firstName: 'Demo',
                  lastName: 'User',
                  username: 'demouser',
                  avatar: null,
                  createdAt: new Date().toISOString(),
                }, 'demo_token_netlify_123');
                navigate('/dashboard');
              }}
              className="w-full py-2 px-3 mt-2 rounded text-xs font-medium border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 hover:text-blue-200 transition-all flex items-center justify-center gap-1.5 space-grotesk"
            >
              ⚡ Instant Demo Access (Explore Platform)
            </button>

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
                onClick={() => alert('Google Sign In coming soon!')}
                className="!px-2"
              >
                <span className="hidden sm:inline">Google</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                icon={<Apple size={16} />}
                onClick={() => alert('Apple Sign In coming soon!')}
                className="!px-2"
              >
                <span className="hidden sm:inline">Apple</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                icon={<MailIcon size={16} />}
                onClick={() => alert('Email Sign In coming soon!')}
                className="!px-2"
              >
                <span className="hidden sm:inline">Email</span>
              </Button>
            </div>
          </form>

          <div className="mt-4 text-center">
            <p className="text-gray-400 text-xs space-grotesk">
              New to OLAI?{' '}
              <Link
                to="/signup"
                className="text-white hover:text-gray-300 font-medium transition-colors"
              >
                Create Account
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

