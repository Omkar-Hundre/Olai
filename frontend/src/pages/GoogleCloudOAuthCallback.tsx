/**
 * Google Cloud OAuth Callback Page
 * Handles OAuth redirect and sends code back to parent window
 */

import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

export const GoogleCloudOAuthCallback = () => {
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  useEffect(() => {
    if (code) {
      // Send code to parent window if opened in popup
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(
          {
            type: 'google-cloud-oauth-callback',
            code,
          },
          window.location.origin
        );
        // Close the popup after a short delay
        setTimeout(() => {
          window.close();
        }, 100);
      } else {
        // If not in popup, redirect to playground or show message
        window.location.href = '/playground';
      }
    } else if (error) {
      // Handle error
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(
          {
            type: 'google-cloud-oauth-callback',
            error,
            errorDescription: searchParams.get('error_description') || 'OAuth error occurred',
          },
          window.location.origin
        );
        setTimeout(() => {
          window.close();
        }, 100);
      } else {
        window.location.href = '/playground';
      }
    }
  }, [code, error, searchParams]);

  return (
    <div className="h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
        <p className="text-gray-600">Completing authentication...</p>
      </div>
    </div>
  );
};

