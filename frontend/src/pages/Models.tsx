import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { HuggingFaceService, ModelSearchResult, SearchParams } from '@/services/huggingface.service';
import { DownloadService } from '@/services/download.service';
import { DownloadedModelsService, DownloadedModel } from '@/services/downloaded-models.service';
import { useActivityStore } from '@/store/activityStore';

// Modular Components
import { SearchHeader } from '@/components/models/SearchHeader';
import { SystemSpecsCard } from '@/components/models/SystemSpecsCard';
import { ModelTable } from '@/components/models/ModelTable';
import { DownloadsView } from '@/components/models/DownloadsView';
import { DownloadConfirmModal } from '@/components/models/DownloadConfirmModal';

export const Models = () => {
  const { theme } = useThemeStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [models, setModels] = useState<ModelSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState<'downloads' | 'likes' | 'trending' | 'recent'>('downloads');
  const [systemSpecs, setSystemSpecs] = useState<any>(null);
  const [selectedModel, setSelectedModel] = useState<ModelSearchResult | null>(null);
  const [viewMode, setViewMode] = useState<'browse' | 'downloads'>('browse');
  const [downloadedModels, setDownloadedModels] = useState<DownloadedModel[]>([]);
  const [downloadedLoading, setDownloadedLoading] = useState(false);
  const [detectedTask, setDetectedTask] = useState<string | undefined>(undefined);
  const [modelToDownload, setModelToDownload] = useState<ModelSearchResult | null>(null);
  const [isStartingDownload, setIsStartingDownload] = useState(false);
  const activities = useActivityStore((state) => state.activities);

  useEffect(() => {
    fetchDownloadedModels();
  }, []);

  useEffect(() => {
    const completedDownloads = activities.filter(
      (activity) => activity.type === 'download' && activity.status === 'completed'
    );
    if (completedDownloads.length > 0) {
      fetchDownloadedModels();
    }
  }, [activities]);

  const isDownloading = (modelId: string) => {
    return activities.some(
      (activity) =>
        activity.type === 'download' &&
        activity.metadata?.modelId === modelId &&
        (activity.status === 'pending' || activity.status === 'downloading')
    );
  };

  const handleSearch = async (newPage: number = 1) => {
    if (!searchQuery.trim()) return;
    try {
      setLoading(true);
      const params: SearchParams = {
        query: searchQuery,
        page: newPage,
        limit: 10,
        sort: sortBy,
      };
      const response = await HuggingFaceService.searchModels(params);
      setModels(response.models);
      setTotalPages(response.totalPages);
      setPage(newPage);
      setSystemSpecs(response.systemSpecs);
      setDetectedTask(response.detectedTask);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (model: ModelSearchResult) => {
    setModelToDownload(model);
  };

  const confirmDownload = async () => {
    if (!modelToDownload) return;
    setIsStartingDownload(true);
    try {
      await DownloadService.downloadModel(
        modelToDownload.modelId,
        modelToDownload.modelId,
        modelToDownload.estimatedSize || 0,
        modelToDownload.pipeline_tag || 'unknown'
      );
      setModelToDownload(null);
    } catch (error: any) {
      alert(error.message || 'Failed to start download');
    } finally {
      setIsStartingDownload(false);
    }
  };

  const handleCancelDownload = async (model: any) => {
    try {
      await DownloadService.cancelDownload(model.modelId);
    } catch (error: any) {
      alert(error.message || 'Failed to cancel download');
    }
  };

  const fetchDownloadedModels = async () => {
    try {
      setDownloadedLoading(true);
      const models = await DownloadedModelsService.getDownloadedModels();
      setDownloadedModels(models);
    } catch (error) {
      console.error('Failed to fetch downloaded models:', error);
    } finally {
      setDownloadedLoading(false);
    }
  };

  const handleDeleteModel = async (modelId: string) => {
    if (!confirm('Are you sure you want to delete this model?')) return;
    try {
      await DownloadedModelsService.deleteDownloadedModel(modelId);
      await fetchDownloadedModels();
    } catch (error: any) {
      alert(error.message || 'Failed to delete model');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 py-6">
      <SearchHeader
        theme={theme}
        viewMode={viewMode}
        setViewMode={setViewMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        handleSearch={handleSearch}
        loading={loading}
        sortBy={sortBy}
        setSortBy={setSortBy}
      />

      {viewMode === 'browse' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-4 items-start">
            <div className="flex-1">
              <SystemSpecsCard theme={theme} systemSpecs={systemSpecs} />
            </div>
            {detectedTask && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`px-4 py-3 rounded-xl border flex flex-col gap-1 min-w-[200px] ${theme === 'light'
                  ? 'bg-blue-50 border-blue-100'
                  : 'bg-blue-500/10 border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]'
                  }`}
              >
                <span className="text-[10px] uppercase tracking-wider font-bold text-blue-400">Detected Category</span>
                <span className="text-lg font-bold capitalize space-grotesk">{detectedTask.replace(/-/g, ' ')}</span>
              </motion.div>
            )}
          </div>

          {models.length > 0 && (
            <div className="space-y-4">
              <ModelTable
                theme={theme}
                models={models}
                isDownloading={isDownloading}
                handleDownload={handleDownload}
                handleCancelDownload={handleCancelDownload}
                setSelectedModel={setSelectedModel}
              />

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6">
                  <button
                    onClick={() => handleSearch(page - 1)}
                    disabled={page === 1 || loading}
                    className="p-2 rounded-lg hover:bg-white/5 disabled:opacity-30"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <span className="text-sm font-medium">Page {page} of {totalPages}</span>
                  <button
                    onClick={() => handleSearch(page + 1)}
                    disabled={page === totalPages || loading}
                    className="p-2 rounded-lg hover:bg-white/5 disabled:opacity-30"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <DownloadsView
          theme={theme}
          activities={activities}
          downloadedModels={downloadedModels}
          downloadedLoading={downloadedLoading}
          fetchDownloadedModels={fetchDownloadedModels}
          handleCancelDownload={handleCancelDownload}
          handleDeleteModel={handleDeleteModel}
          setViewMode={setViewMode}
        />
      )}

      {/* Detail Modal Placeholder */}
      <AnimatePresence>
        {selectedModel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className={`relative w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden glass-effect ${theme === 'light' ? 'bg-white' : 'bg-gray-900 border border-white/10'}`}>
              <div className="p-6 border-b border-white/10 flex justify-between items-center">
                <h3 className="text-xl font-bold">{selectedModel.modelId}</h3>
                <button onClick={() => setSelectedModel(null)} className="p-1 hover:bg-white/10 rounded-lg">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-full text-xs">
                    {selectedModel.pipeline_tag}
                  </span>
                  <span className="px-3 py-1 bg-green-500/20 text-green-400 border border-green-500/30 rounded-full text-xs">
                    {HuggingFaceService.formatBytes(selectedModel.estimatedSize || 0)}
                  </span>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">System Compatibility</h4>
                  <div className={`p-4 rounded-lg ${theme === 'light' ? 'bg-gray-50' : 'bg-white/5 border border-white/5'}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-bold text-lg">{selectedModel.compatibility.score}% Match</span>
                    </div>
                    <ul className="space-y-1">
                      {selectedModel.compatibility.reasons.map((reason, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <span className="text-blue-400 mt-1">•</span>
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    onClick={() => { handleDownload(selectedModel); setSelectedModel(null); }}
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-all"
                  >
                    Install Model
                  </button>
                  <a
                    href={`https://huggingface.co/${selectedModel.modelId}`}
                    target="_blank"
                    className="px-6 py-3 border border-white/20 hover:bg-white/5 rounded-lg flex items-center gap-2"
                  >
                    HF Page <ExternalLink size={16} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Download Confirmation Modal */}
      <DownloadConfirmModal
        theme={theme}
        model={modelToDownload}
        onConfirm={confirmDownload}
        onCancel={() => { setModelToDownload(null); setIsStartingDownload(false); }}
        isStarting={isStartingDownload}
      />
    </div>
  );
};
