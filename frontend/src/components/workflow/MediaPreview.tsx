/**
 * Media Preview Component
 * Displays different types of media files with appropriate previews
 */

import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Eye, X } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { MediaFile } from './WorkflowNode';
import { api } from '@/lib/axios';

interface MediaPreviewProps {
  file: MediaFile;
  onRemove?: () => void;
  showControls?: boolean;
  size?: 'small' | 'medium' | 'large';
}

export const MediaPreview = ({
  file,
  onRemove,
  showControls = true,
  size = 'medium'
}: MediaPreviewProps) => {
  const { theme } = useThemeStore();
  const [isPlaying, setIsPlaying] = useState(false);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [resolvedPreviewUrl, setResolvedPreviewUrl] = useState<string>(file.thumbnail || file.url || '');
  const [resolvedFullUrl, setResolvedFullUrl] = useState<string>(file.url || '');
  const blobUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let isMounted = true;

    const registerBlobUrl = (url?: string) => {
      if (url && url.startsWith('blob:')) {
        blobUrlsRef.current.add(url);
      }
      return url;
    };

    const cleanupBlobUrls = () => {
      blobUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {
          // ignore revoke errors
        }
      });
      blobUrlsRef.current.clear();
    };

    const preferredPreview = file.thumbnail || file.url || '';
    setResolvedPreviewUrl(preferredPreview);
    setResolvedFullUrl(file.url || '');

    const isSecureResource = (url?: string) => {
      if (!url) return false;
      if (url.startsWith('data:') || url.startsWith('blob:')) return false;
      // 🚀 NEW: /api/static/ is public, don't fetch as blob
      if (url.includes('/api/static/')) return false;
      // for relative paths or absolute URLs pointing to our old uploaded API
      return url.includes('/api/uploaded/');
    };

    const fetchProtectedResource = async () => {
      const targetUrl = file.serverUrl || file.url || '';
      if (!targetUrl) return;

      // Skip PDFs
      const isPdf = file.mimeType === 'application/pdf' ||
        file.type === 'document' ||
        (file.name && file.name.toLowerCase().endsWith('.pdf'));

      if (isPdf) {
        setResolvedFullUrl(targetUrl);
        return;
      }

      try {
        const response = await api.get(targetUrl, {
          responseType: 'blob',
          headers: {
            'Accept': file.mimeType || 'image/*,video/*,audio/*',
          },
        });

        if (!isMounted) return;

        // 🛡️ SECURITY & STABILITY: Check if we actually got a blob or an error-json-as-blob
        if (response.data instanceof Blob && response.data.size > 0) {
          // If it's application/json, it's an error message (like 401/404)
          if (response.data.type === 'application/json') {
            const text = await response.data.text();
            console.warn(`[MediaPreview] Server returned error for ${file.name}:`, text);
            return;
          }

          const blobUrl = registerBlobUrl(URL.createObjectURL(response.data)) || '';
          setResolvedFullUrl(blobUrl);

          // Only override preview if needed
          if (!preferredPreview || preferredPreview.startsWith('/api/')) {
            setResolvedPreviewUrl(blobUrl);
          }
        } else {
          console.warn('[MediaPreview] Received empty or invalid blob for:', file.name);
        }
      } catch (error: any) {
        if (error.response?.status === 204 || error.code === 'ERR_NETWORK') return;
        console.warn(`[MediaPreview] Failed to fetch protected media (${file.name}):`, error.message);
      }
    };

    if (isSecureResource(preferredPreview) || isSecureResource(file.url) || isSecureResource(file.serverUrl)) {
      // 🚀 optimization: Only cleanup if we are actually about to fetch a NEW one
      // cleanupBlobUrls(); // Delay cleanup to avoid ERR_FILE_NOT_FOUND flicker
      fetchProtectedResource();
    }

    return () => {
      isMounted = false;
      cleanupBlobUrls();
    };
  }, [file]);

  const getSizeClasses = () => {
    switch (size) {
      case 'small':
        return 'w-16 h-16';
      case 'large':
        return 'w-32 h-32';
      default:
        return 'w-24 h-24';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderImagePreview = () => (
    <div className="relative group">
      <img
        src={resolvedPreviewUrl}
        alt={file.name}
        className={`${getSizeClasses()} object-cover rounded-lg border ${theme === 'light' ? 'border-gray-200' : 'border-white/20'
          }`}
        onError={(e) => {
          // Fallback to original URL if thumbnail fails
          if (file.thumbnail && e.currentTarget.src === file.thumbnail) {
            e.currentTarget.src = resolvedFullUrl;
          }
        }}
      />
      {file.dimensions && (
        <div className={`absolute bottom-1 right-1 px-1 py-0.5 rounded text-xs ${theme === 'light' ? 'bg-black/70 text-white' : 'bg-white/70 text-black'
          }`}>
          {file.dimensions.width}×{file.dimensions.height}
        </div>
      )}
      {showControls && (
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
          <button
            onClick={() => setShowFullscreen(true)}
            className={`p-2 rounded-full ${theme === 'light' ? 'bg-white text-gray-900' : 'bg-gray-900 text-white'
              }`}
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  const renderAudioPreview = () => (
    <div className={`${getSizeClasses()} rounded-lg border flex flex-col items-center justify-center p-2 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/20 bg-gray-800'
      }`}>
      <div className="text-2xl mb-1">🎵</div>
      <div className="text-xs text-center truncate w-full" title={file.name}>
        {file.name}
      </div>
      {file.duration && (
        <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
          }`}>
          {formatDuration(file.duration)}
        </div>
      )}
      {showControls && (
        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className={`mt-1 p-1 rounded-full ${theme === 'light' ? 'bg-purple-100 text-purple-600' : 'bg-purple-900/30 text-purple-400'
            }`}
        >
          {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        </button>
      )}
    </div>
  );

  const renderVideoPreview = () => (
    <div className="relative group">
      <video
        src={resolvedFullUrl}
        poster={resolvedPreviewUrl}
        className={`${getSizeClasses()} object-cover rounded-lg border ${theme === 'light' ? 'border-gray-200' : 'border-white/20'
          }`}
        controls={showControls}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      {file.dimensions && (
        <div className={`absolute bottom-1 right-1 px-1 py-0.5 rounded text-xs ${theme === 'light' ? 'bg-black/70 text-white' : 'bg-white/70 text-black'
          }`}>
          {file.dimensions.width}×{file.dimensions.height}
        </div>
      )}
      {file.duration && (
        <div className={`absolute top-1 right-1 px-1 py-0.5 rounded text-xs ${theme === 'light' ? 'bg-black/70 text-white' : 'bg-white/70 text-black'
          }`}>
          {formatDuration(file.duration)}
        </div>
      )}
    </div>
  );

  const renderDocumentPreview = () => (
    <div className={`${getSizeClasses()} rounded-lg border flex flex-col items-center justify-center p-2 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/20 bg-gray-800'
      }`}>
      <div className="text-2xl mb-1">📄</div>
      <div className="text-xs text-center truncate w-full" title={file.name}>
        {file.name}
      </div>
      <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
        }`}>
        {formatFileSize(file.size)}
      </div>
    </div>
  );

  const renderGenericPreview = () => (
    <div className={`${getSizeClasses()} rounded-lg border flex flex-col items-center justify-center p-2 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/20 bg-gray-800'
      }`}>
      <div className="text-2xl mb-1">📎</div>
      <div className="text-xs text-center truncate w-full" title={file.name}>
        {file.name}
      </div>
      <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
        }`}>
        {formatFileSize(file.size)}
      </div>
    </div>
  );

  const renderPreview = () => {
    switch (file.type) {
      case 'image':
        return renderImagePreview();
      case 'audio':
        return renderAudioPreview();
      case 'video':
        return renderVideoPreview();
      case 'document':
        return renderDocumentPreview();
      default:
        return renderGenericPreview();
    }
  };

  return (
    <>
      <div className="relative">
        {renderPreview()}
        {onRemove && (
          <button
            onClick={onRemove}
            className={`absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-xs ${theme === 'light'
              ? 'bg-red-500 text-white hover:bg-red-600'
              : 'bg-red-600 text-white hover:bg-red-700'
              }`}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Fullscreen Modal */}
      {showFullscreen && file.type === 'image' && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setShowFullscreen(false)}
        >
          <div className="relative max-w-4xl max-h-full">
            <img
              src={resolvedFullUrl}
              alt={file.name}
              className="max-w-full max-h-full object-contain rounded-lg"
            />
            <button
              onClick={() => setShowFullscreen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 text-white hover:bg-white/30 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default MediaPreview;
