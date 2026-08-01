import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
import { FileUploadService } from '@/services/fileUpload.service';

export const metadata: NodeDefinition = {
    id: 'file-upload',
    label: 'File Upload',
    category: 'Input / Output',
    icon: '📤',
    description: 'Upload files to use in the workflow',
    inputs: [],
    outputs: [
        { name: 'text', type: 'text', description: 'Upload status description' },
        { name: 'files', type: 'any', description: 'The uploaded file(s)' },
        { name: 'data', type: 'json', description: 'File metadata (size, type, etc.)' },
    ],
    settingsSchema: [],
    requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity }) => {
    const files = input?.files || input?.inputFiles || [];
    if (!files || files.length === 0) throw new Error('No files provided');

    const uploadedFiles = await FileUploadService.uploadFiles(Array.from(files), {
        maxFileSize: settings?.maxSize ? settings.maxSize * 1024 * 1024 : 50 * 1024 * 1024,
        allowedTypes: settings?.accept,
        maxFiles: settings?.maxFiles || 10,
        generateThumbnail: settings?.generateThumbnail ?? true,
        compressImages: settings?.compressImages ?? true,
        quality: settings?.quality ?? 0.8
    });

    const standardizedFiles = uploadedFiles;
    const resultText = `Files uploaded: ${standardizedFiles.length} file(s)`;

    addActivity({
        type: 'activity',
        title: 'Files Uploaded',
        description: resultText,
        status: 'completed',
    });

    return {
        text: resultText,
        files: standardizedFiles,
        data: { count: standardizedFiles.length, files: standardizedFiles.map(f => ({ name: f.name, size: f.size, type: f.type })) }
    };
};
