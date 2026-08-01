import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Loader2, ChevronDown, Check } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { APIProvider } from '@/config/apiProviders';
import { APIKeyService, APIKey } from '@/services/apikey.service';

interface AddAPIKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  provider: APIProvider | null;
  existingKeys?: APIKey[];
  editingKey?: APIKey | null;
}

export const AddAPIKeyModal = ({ isOpen, onClose, onSuccess, provider, existingKeys = [], editingKey }: AddAPIKeyModalProps) => {
  const { theme } = useThemeStore();
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [showModelDropdown, setShowModelDropdown] = useState(false);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen && provider) {
      if (editingKey) {
        // Populate form with existing key data
        const initialData: Record<string, string> = { name: editingKey.name };
        
        // Load decrypted key values for editing
        APIKeyService.getDecryptedKey(editingKey.id).then(decrypted => {
          // Map decrypted values to form fields
          provider.fields.forEach(field => {
            if (field.name === 'apiKey' || field.name === 'accessToken' || field.name === 'connectionString') {
              initialData[field.name] = decrypted.keyValue || '';
            } else if (field.name === 'apiSecret' || field.name === 'clientSecret' || field.name === 'secretKey') {
              initialData[field.name] = decrypted.secretValue || '';
            } else if (editingKey.additionalData && editingKey.additionalData[field.name]) {
              initialData[field.name] = editingKey.additionalData[field.name] || '';
            } else {
              initialData[field.name] = '';
            }
          });
          setFormData(initialData);
        }).catch(err => {
          console.error('Failed to load decrypted key:', err);
          setError('Failed to load API key for editing');
        });
        
        // Set model if available in additionalData
        if (editingKey.additionalData?.model) {
          setSelectedModel(editingKey.additionalData.model);
        } else {
          setSelectedModel(provider.models?.[0]?.id || '');
        }
      } else {
        // Initialize form data with empty values for new key
        const initialData: Record<string, string> = { name: provider.name };
        provider.fields.forEach(field => {
          initialData[field.name] = '';
        });
        setFormData(initialData);
        setSelectedModel(provider.models?.[0]?.id || '');
      }
      setError(null);
    } else if (!isOpen) {
      setFormData({});
      setSelectedModel('');
      setError(null);
    }
  }, [isOpen, provider, editingKey]);

  const handleInputChange = (fieldName: string, value: string) => {
    setFormData(prev => ({ ...prev, [fieldName]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider) return;

    setIsSubmitting(true);
    setError(null);

    try {
      // Validate required fields
      const missingFields = provider.fields
        .filter(field => field.required && !formData[field.name])
        .map(field => field.label);

      if (missingFields.length > 0) {
        throw new Error(`Please fill in: ${missingFields.join(', ')}`);
      }

      // Validate API key name
      if (!formData.name || formData.name.trim().length === 0) {
        throw new Error('Please provide a name for your API key');
      }

      // Check for duplicate names (only for new keys, not when editing)
      if (!editingKey) {
        const trimmedName = formData.name.trim();
        const isDuplicate = existingKeys.some(key => 
          key.name.toLowerCase() === trimmedName.toLowerCase()
        );
        
        if (isDuplicate) {
          throw new Error('An API key with this name already exists. Please choose a different name.');
        }
      } else {
        // When editing, check if name changed and conflicts with another key
        const trimmedName = formData.name.trim();
        if (trimmedName.toLowerCase() !== editingKey.name.toLowerCase()) {
          const isDuplicate = existingKeys.some(key => 
            key.id !== editingKey.id && key.name.toLowerCase() === trimmedName.toLowerCase()
          );
          
          if (isDuplicate) {
            throw new Error('An API key with this name already exists. Please choose a different name.');
          }
        }
      }

      // Prepare data for API
      const apiKeyData: any = {
        provider: provider.id,
        name: formData.name.trim(),
        keyType: provider.id === 'mongodb' ? 'connection_string' : 'api_key',
        keyValue: formData.apiKey || formData.accessToken || formData.clientId || formData.connectionString || '',
        description: provider.description,
        model: selectedModel,
      };

      // Handle additional fields
      const additionalData: Record<string, any> = {};
      provider.fields.forEach(field => {
        if (field.name !== 'apiKey' && field.name !== 'accessToken' && formData[field.name]) {
          additionalData[field.name] = formData[field.name];
        }
      });

      if (Object.keys(additionalData).length > 0) {
        apiKeyData.additionalData = additionalData;
      }

      // Handle secret fields
      if (formData.apiSecret || formData.clientSecret || formData.secretKey) {
        apiKeyData.secretValue = formData.apiSecret || formData.clientSecret || formData.secretKey;
      }

      if (editingKey) {
        // Update existing key
        await APIKeyService.updateAPIKey(editingKey.id, apiKeyData);
      } else {
        // Create new key
        await APIKeyService.createAPIKey(apiKeyData);
      }
      
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('API Key creation error:', err);
      
      // Handle specific error cases
      if (err.response?.status === 409) {
        setError('An API key with this name already exists. Please choose a different name.');
      } else if (err.response?.status === 400) {
        setError('Invalid API key format or missing required information. Please check your input.');
      } else if (err.response?.status === 500) {
        setError('Server error occurred. This might be due to a duplicate API key name or invalid credentials. Please try a different name.');
      } else if (err.message) {
        setError(err.message);
      } else {
        setError('Failed to add API key. Please check your input and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !provider) return null;

  const selectedModelData = provider.models?.find(m => m.id === selectedModel);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[50000] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className={`relative w-full max-w-md max-h-[75vh] rounded-lg shadow-xl overflow-hidden ${
            theme === 'light' ? 'bg-white border border-gray-200' : 'bg-gray-900 border border-gray-700'
          }`}
        >
          {/* Header */}
          <div className={`px-4 py-3 border-b ${theme === 'light' ? 'border-gray-200 bg-white' : 'border-gray-700 bg-gray-900'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-md overflow-hidden bg-white border border-gray-200 flex items-center justify-center">
                  <img 
                    src={provider.icon} 
                    alt={provider.name}
                    className="w-5 h-5 object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                  <div className="hidden w-5 h-5 bg-gray-200 rounded flex items-center justify-center text-gray-600 text-xs font-semibold">
                    {provider.name.charAt(0)}
                  </div>
                </div>
                <div>
                  <h2 className={`text-base font-semibold michroma ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    {editingKey ? 'Edit' : 'Add'} {provider.name} API Key
                  </h2>
                </div>
              </div>
              <button
                onClick={onClose}
                className={`p-1 rounded-md transition-colors ${
                  theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-gray-800'
                }`}
              >
                <X size={16} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="overflow-y-auto max-h-[calc(75vh-120px)]">
            <div className="p-4 space-y-3">
              {/* Provider Info */}
              <div className={`p-3 rounded-md border ${
                theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-gray-800/50 border-gray-700'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className={`text-xs space-grotesk ${
                      theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                    }`}>
                      {provider.description}
                    </p>
                  </div>
                  <a
                    href={provider.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-3 inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 space-grotesk transition-colors font-medium"
                  >
                    Get API Key <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-2 rounded-md bg-red-50 border border-red-200 dark:bg-red-900/20 dark:border-red-800">
                  <p className="text-xs text-red-600 dark:text-red-400 space-grotesk">{error}</p>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-3">
                {/* Name Field */}
                <div>
                  <label className={`block text-sm font-medium space-grotesk mb-1 ${
                    theme === 'light' ? 'text-gray-900' : 'text-white'
                  }`}>
                    API Key Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name || ''}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder={`My ${provider.name} Key`}
                    className={`w-full px-3 py-2 rounded-md space-grotesk text-sm transition-colors ${
                      theme === 'light'
                        ? 'bg-white border border-gray-300 text-gray-900 focus:border-gray-500 focus:ring-1 focus:ring-gray-500'
                        : 'bg-gray-800 border border-gray-600 text-white focus:border-gray-400 focus:ring-1 focus:ring-gray-400'
                    } focus:outline-none`}
                    required
                  />
                </div>

                {/* Model Selection */}
                {provider.models && provider.models.length > 0 && (
                  <div>
                    <label className={`block text-sm font-medium space-grotesk mb-1 ${
                      theme === 'light' ? 'text-gray-900' : 'text-white'
                    }`}>
                      Model <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowModelDropdown(!showModelDropdown)}
                        className={`w-full px-3 py-2 rounded-md space-grotesk text-sm transition-colors flex items-center justify-between ${
                          theme === 'light'
                            ? 'bg-white border border-gray-300 text-gray-900 hover:bg-gray-50'
                            : 'bg-gray-800 border border-gray-600 text-white hover:bg-gray-700'
                        }`}
                      >
                        <div className="text-left">
                          <div className="font-medium">{selectedModelData?.name || 'Select a model'}</div>
                        </div>
                        <ChevronDown size={14} className={`transition-transform ${showModelDropdown ? 'rotate-180' : ''}`} />
                      </button>

                      {showModelDropdown && (
                        <div className={`absolute top-full left-0 right-0 mt-1 rounded-md border shadow-lg z-10 max-h-40 overflow-y-auto ${
                          theme === 'light' ? 'bg-white border-gray-300' : 'bg-gray-800 border-gray-600'
                        }`}>
                          {provider.models.map((model) => (
                            <button
                              key={model.id}
                              type="button"
                              onClick={() => {
                                setSelectedModel(model.id);
                                setShowModelDropdown(false);
                              }}
                              className={`w-full px-3 py-2 text-left space-grotesk text-sm transition-colors flex items-center justify-between ${
                                selectedModel === model.id
                                  ? theme === 'light'
                                    ? 'bg-blue-50 text-blue-900'
                                    : 'bg-blue-500/20 text-blue-400'
                                  : theme === 'light'
                                  ? 'hover:bg-gray-50 text-gray-900'
                                  : 'hover:bg-gray-700 text-white'
                              }`}
                            >
                              <div>
                                <div className="font-medium">{model.name}</div>
                              </div>
                              {selectedModel === model.id && (
                                <Check size={14} className="text-blue-500" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Dynamic Fields */}
                {provider.fields.map(field => (
                  <div key={field.name}>
                    <label className={`block text-sm font-medium space-grotesk mb-1 ${
                      theme === 'light' ? 'text-gray-900' : 'text-white'
                    }`}>
                      {field.label} {field.required && <span className="text-red-500">*</span>}
                    </label>
                    {field.description && (
                      <p className={`text-xs space-grotesk mb-1 ${
                        theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                      }`}>
                        {field.description}
                      </p>
                    )}
                    {(field.type as string) === 'textarea' ? (
                      <textarea
                        value={formData[field.name] || ''}
                        onChange={(e) => handleInputChange(field.name, e.target.value)}
                        placeholder={field.placeholder}
                        rows={3}
                        className={`w-full px-3 py-2 rounded-md space-grotesk text-sm transition-colors resize-none ${
                          theme === 'light'
                            ? 'bg-white border border-gray-300 text-gray-900 focus:border-gray-500 focus:ring-1 focus:ring-gray-500'
                            : 'bg-gray-800 border border-gray-600 text-white focus:border-gray-400 focus:ring-1 focus:ring-gray-400'
                        } focus:outline-none`}
                        required={field.required}
                      />
                    ) : (
                      <input
                        type={field.type}
                        value={formData[field.name] || ''}
                        onChange={(e) => handleInputChange(field.name, e.target.value)}
                        placeholder={field.placeholder}
                        className={`w-full px-3 py-2 rounded-md space-grotesk text-sm transition-colors ${
                          theme === 'light'
                            ? 'bg-white border border-gray-300 text-gray-900 focus:border-gray-500 focus:ring-1 focus:ring-gray-500'
                            : 'bg-gray-800 border border-gray-600 text-white focus:border-gray-400 focus:ring-1 focus:ring-gray-400'
                        } focus:outline-none`}
                        required={field.required}
                      />
                    )}
                  </div>
                ))}
              </form>
            </div>
          </div>

          {/* Footer */}
          <div className={`px-4 py-3 border-t flex items-center justify-between ${
            theme === 'light' ? 'border-gray-200 bg-white' : 'border-gray-700 bg-gray-900'
          }`}>
            <button
              type="button"
              onClick={onClose}
              className={`px-3 py-1.5 rounded-md text-sm font-medium space-grotesk transition-colors ${
                theme === 'light'
                  ? 'text-gray-600 hover:bg-gray-100'
                  : 'text-gray-400 hover:bg-gray-800'
              }`}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className={`px-4 py-1.5 rounded-md text-sm font-medium space-grotesk transition-colors flex items-center gap-2 ${
                theme === 'light'
                  ? 'bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400'
                  : 'bg-white text-black hover:bg-gray-200 disabled:bg-gray-600'
              } disabled:cursor-not-allowed`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {editingKey ? 'Updating...' : 'Adding...'}
                </>
              ) : (
                editingKey ? 'Update API Key' : 'Add API Key'
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
