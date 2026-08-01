import { prisma } from '../db/client';

export class DashboardService {
  async getOverview(userId: string) {
    // Get project count
    const projectCount = await prisma.project.count({
      where: { userId },
    });

    // Mock data for now - will be replaced with real data later
    return {
      totalProjects: projectCount,
      linesOfCode: 15420,
      modelsInstalled: 8,
      activeWorkflows: 3,
      totalRuns: 127,
      successRate: 94.5,
    };
  }

  async getModels(userId: string) {
    // Mock data - will be replaced with real model management
    return [
      {
        id: '1',
        name: 'Gemini 2.0 Flash',
        type: 'api',
        status: 'active',
        provider: 'Google',
        lastUsed: new Date().toISOString(),
        usage: { tokens: 125000, cost: 2.45 },
      },
      {
        id: '2',
        name: 'GPT-4 Turbo',
        type: 'api',
        status: 'active',
        provider: 'OpenAI',
        lastUsed: new Date(Date.now() - 86400000).toISOString(),
        usage: { tokens: 89000, cost: 8.90 },
      },
      {
        id: '3',
        name: 'LLaMA 3.1 8B',
        type: 'local',
        status: 'active',
        provider: 'Meta',
        lastUsed: new Date(Date.now() - 172800000).toISOString(),
        size: '4.7 GB',
      },
      {
        id: '4',
        name: 'Claude 3.5 Sonnet',
        type: 'api',
        status: 'inactive',
        provider: 'Anthropic',
        lastUsed: new Date(Date.now() - 604800000).toISOString(),
        usage: { tokens: 45000, cost: 6.75 },
      },
    ];
  }

  async getIntegrations(userId: string) {
    // Mock data - will be replaced with real integration management
    return [
      {
        id: '1',
        name: 'GitHub',
        icon: 'github',
        status: 'connected',
        connectedAt: new Date(Date.now() - 2592000000).toISOString(),
      },
      {
        id: '2',
        name: 'Firebase',
        icon: 'firebase',
        status: 'connected',
        connectedAt: new Date(Date.now() - 1296000000).toISOString(),
      },
      {
        id: '3',
        name: 'VS Code',
        icon: 'vscode',
        status: 'connected',
        connectedAt: new Date(Date.now() - 604800000).toISOString(),
      },
      {
        id: '4',
        name: 'Supabase',
        icon: 'supabase',
        status: 'disconnected',
        connectedAt: null,
      },
    ];
  }

  async getPlugins(userId: string) {
    // Mock data - will be replaced with real plugin management
    return [
      {
        id: '1',
        name: 'Code Analyzer',
        description: 'Analyze code quality and complexity',
        status: 'active',
        version: '1.2.0',
      },
      {
        id: '2',
        name: 'Summarizer',
        description: 'Generate summaries from documents',
        status: 'active',
        version: '2.0.1',
      },
      {
        id: '3',
        name: 'Bug Detector',
        description: 'Detect potential bugs in code',
        status: 'active',
        version: '1.5.3',
      },
    ];
  }

  async getActivity(userId: string) {
    // Mock data - will be replaced with real activity tracking
    return [
      {
        id: '1',
        type: 'success',
        title: 'Workflow Completed',
        message: 'Patient Monitor workflow completed successfully',
        project: 'Post-Op Monitor',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: '2',
        type: 'optimization',
        title: 'Optimization Available',
        message: 'Switch to Gemini 2.0 Flash to reduce costs by 40%',
        project: 'Chat Assistant',
        timestamp: new Date(Date.now() - 7200000).toISOString(),
      },
      {
        id: '3',
        type: 'error',
        title: 'Model Error',
        message: 'LLaMA 3.1 failed to load - insufficient memory',
        project: 'Code Analyzer',
        timestamp: new Date(Date.now() - 10800000).toISOString(),
      },
      {
        id: '4',
        type: 'info',
        title: 'New Template Available',
        message: 'RAG Document Q&A template added to library',
        timestamp: new Date(Date.now() - 14400000).toISOString(),
      },
    ];
  }

  async getHealthMetrics(userId: string) {
    // Mock data - will be replaced with real health monitoring
    return {
      models: [
        {
          name: 'Gemini 2.0 Flash',
          health: 98,
          latency: 245,
          uptime: 99.9,
          status: 'healthy',
        },
        {
          name: 'GPT-4 Turbo',
          health: 95,
          latency: 1200,
          uptime: 99.5,
          status: 'healthy',
        },
        {
          name: 'LLaMA 3.1 8B',
          health: 72,
          latency: 3500,
          uptime: 87.3,
          status: 'degraded',
        },
        {
          name: 'Claude 3.5 Sonnet',
          health: 100,
          latency: 890,
          uptime: 100,
          status: 'healthy',
        },
      ],
      system: {
        cpu: 45,
        memory: 62,
        disk: 38,
        gpu: 28,
      },
    };
  }

  async getRecentProjects(userId: string) {
    const projects = await prisma.project.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 6,
    });

    return projects.map(p => ({
      id: p.id,
      title: p.name,
      description: p.description || 'AI Generated Workflow',
      status: p.status,
      updatedAt: p.updatedAt
    }));
  }

  async getTemplates() {
    // Mock data - will be replaced with real template management
    return [
      {
        id: '1',
        name: 'RAG Document Q&A',
        description: 'Question answering over documents with RAG',
        category: 'RAG',
        icon: 'file-text',
        popular: true,
      },
      {
        id: '2',
        name: 'Multi-Agent Chat',
        description: 'Collaborative AI agents for complex tasks',
        category: 'Multi-Agent',
        icon: 'users',
        popular: true,
      },
      {
        id: '3',
        name: 'Code Analysis',
        description: 'Analyze and review code quality',
        category: 'Development',
        icon: 'code',
        popular: false,
      },
      {
        id: '4',
        name: 'Image Classification',
        description: 'Classify images with vision models',
        category: 'Vision',
        icon: 'image',
        popular: true,
      },
      {
        id: '5',
        name: 'Sentiment Analysis',
        description: 'Analyze sentiment in text data',
        category: 'NLP',
        icon: 'message-circle',
        popular: false,
      },
      {
        id: '6',
        name: 'Data Extraction',
        description: 'Extract structured data from documents',
        category: 'Data',
        icon: 'database',
        popular: false,
      },
    ];
  }

  async getSystemStatus() {
    return {
      status: 'online',
      version: '1.0.0-beta',
      autoUpdate: true,
      lastUpdate: new Date(Date.now() - 86400000).toISOString(),
      uptime: 345600, // seconds
    };
  }
}

