import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import cookie from '@fastify/cookie';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fastifyStatic from '@fastify/static';
import net from 'net';
import { config } from './config';
import { logger } from './utils/logger';
import { authRoutes } from './routes/auth.routes';
import { dashboardRoutes } from './routes/dashboard.routes';
import { systemRoutes } from './routes/system.routes';
import { huggingfaceRoutes } from './routes/huggingface.routes';
import { userSettingsRoutes } from './routes/user-settings.routes';
import { downloadedModelsRoutes } from './routes/downloaded-models.routes';
import { modelDownloadRoutes } from './routes/model-download.routes';
import { fileStorageRoutes } from './routes/fileStorage.routes';
import { fileUploadRoutes } from './routes/file-upload.routes';
import { prisma } from './db/client';
import { collectSystemInfoForAllUsers } from './scripts/collect-system-info';
import { nlpService } from './services/nlp.service';

// Create Fastify instance
const fastify = Fastify({
  logger: config.server.env === 'development',
  requestIdLogLabel: 'reqId',
  disableRequestLogging: false,
  bodyLimit: 50 * 1024 * 1024, // 50MB
});

// Register plugins
async function registerPlugins() {
  // CORS
  await fastify.register(cors, {
    origin: config.cors.origin,
    credentials: true,
  });

  // JWT
  await fastify.register(jwt, {
    secret: config.jwt.secret,
    sign: {
      expiresIn: config.jwt.expiresIn,
    },
  });

  // Cookie
  await fastify.register(cookie, {
    secret: config.jwt.secret,
    parseOptions: {},
  });

  // Static Files (for generated images/temp content + uploaded files)
  await fastify.register(fastifyStatic, {
    root: [
      path.join(process.cwd(), 'temp'),
      path.join(process.cwd(), 'LLM_NOAPI_Automation', 'temp'),
      path.join(process.cwd(), 'uploads', 'files'),
    ],
    prefix: '/api/static/',
    decorateReply: false
  });

  logger.info('Plugins registered successfully');
}

// Register routes
async function registerRoutes() {
  // Global hook for public routes bypass
  fastify.addHook('onRequest', async (request, reply) => {
    const url = request.url.toLowerCase();

    // Check if it's a public path
    const isPublicHuggingFace = url.startsWith('/api/huggingface/search');
    const isAuth = url.startsWith('/api/auth');
    const isStatic = url.startsWith('/api/static');
    const isWebhook = url.startsWith('/api/triggers/webhook/');
    const isRootOrHealth = url === '/' || url === '/api/health' || url === '/api/auth/health';

    // Explicitly allow public paths
    if (isPublicHuggingFace || isAuth || isStatic || isRootOrHealth || isWebhook) {
      return;
    }

    try {
      await request.jwtVerify();
    } catch (err) {
      logger.warn(`[Auth] Unauthorized access attempt to: ${request.url}`);
      reply.status(401).send({ success: false, error: 'Unauthorized' });
    }
  });

  // Public/Core Routes
  await fastify.register(authRoutes, { prefix: '/api/auth' });
  await fastify.register(huggingfaceRoutes, { prefix: '/api/huggingface' });
  await fastify.register(modelDownloadRoutes, { prefix: '/api/models' });
  await fastify.register(downloadedModelsRoutes, { prefix: '/api/downloaded-models' });

  // Protected Routes
  await fastify.register(async (instance) => {
    // Task System (Unified endpoint)
    const { taskRoutes } = await import('./routes/task.routes');
    await instance.register(taskRoutes, { prefix: '/api' });

    // Initialize task system
    const { initializeTaskSystem } = await import('./tasks/registry');
    initializeTaskSystem();

    // Core Dashboard & Settings
    await instance.register(dashboardRoutes, { prefix: '/api/dashboard' });
    await instance.register(systemRoutes, { prefix: '/api/system' });
    await instance.register(userSettingsRoutes, { prefix: '/api/user-settings' });

    // File Resources
    await instance.register(fileStorageRoutes, { prefix: '/api/files' });
    await instance.register(fileUploadRoutes, { prefix: '/api' });

    // Workflow & Utility
    const { workflowRoutes } = await import('./routes/workflow.routes');
    await instance.register(workflowRoutes, { prefix: '/api/workflow' });

    const { utilityRoutes } = await import('./routes/utility.routes');
    await instance.register(utilityRoutes, { prefix: '/api' });

    // Trigger System
    const { triggerRoutes } = await import('./routes/trigger.routes');
    await instance.register(triggerRoutes, { prefix: '/api/triggers' });

    // Project System
    const { projectRoutes } = await import('./routes/project.routes');
    await instance.register(projectRoutes, { prefix: '/api/projects' });

    // Dynamic Node Generator
    const { nodeGeneratorRoutes } = await import('./routes/node-generator.routes');
    await instance.register(nodeGeneratorRoutes, { prefix: '/api' });
  });

  // Root health check
  fastify.get('/', async (request, reply) => {
    return {
      success: true,
      message: 'OLAI Backend API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  });

  // API health check
  fastify.get('/api/health', async (request, reply) => {
    return {
      success: true,
      message: 'API is healthy',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  });

  logger.info('Routes registered successfully');
}

// Global error handler
fastify.setErrorHandler((error, request, reply) => {
  logger.error('Global error handler', {
    error: error.message,
    stack: error.stack,
    url: request.url,
    method: request.method,
  });

  reply.status(error.statusCode || 500).send({
    success: false,
    error: error.name || 'Internal Server Error',
    message: error.message || 'An unexpected error occurred',
  });
});

// Graceful shutdown
async function gracefulShutdown() {
  logger.info('Shutting down gracefully...');

  // Kill LLM Automation child process first
  if (llmAutoProcess) {
    logger.info('[LLM-Auto] Stopping automation service...');
    llmAutoProcess.kill('SIGTERM');
    llmAutoProcess = null;
  }

  try {
    await fastify.close();
    await prisma.$disconnect();
    logger.info('Server closed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', error);
    process.exit(1);
  }
}

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// ─── LLM_NOAPI_Automation Child Process ──────────────────────────────────────
let llmAutoProcess: ChildProcess | null = null;

function startLLMAutomation() {
  const LLM_DIR = path.join(__dirname, '..', 'LLM_NOAPI_Automation');
  const SERVER_JS = path.join(LLM_DIR, 'src', 'server.js');
  const PORT = 6547;

  // Check if port is already in use
  const checkPort = (port: number): Promise<boolean> => {
    return new Promise((resolve) => {
      const server = net.createServer();
      server.once('error', () => resolve(true)); // Port in use
      server.once('listening', () => {
        server.close();
        resolve(false); // Port free
      });
      server.listen(port);
    });
  };

  logger.info(`🌐 Launching LLM_NOAPI_Automation service on port ${PORT}…`);

  checkPort(PORT).then((inUse) => {
    if (inUse) {
      logger.info(`[LLM-Auto] Port ${PORT} already in use (possibly manual terminal). Skipping auto-launch.`);
      return;
    }

    llmAutoProcess = spawn('node', [SERVER_JS], {
      cwd: LLM_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    });

    llmAutoProcess.stdout?.on('data', (d: Buffer) => {
      d.toString().split('\n').filter(Boolean).forEach(line =>
        logger.info(`[LLM-Auto] ${line}`)
      );
    });

    llmAutoProcess.stderr?.on('data', (d: Buffer) => {
      d.toString().split('\n').filter(Boolean).forEach(line =>
        logger.warn(`[LLM-Auto] ${line}`)
      );
    });

    llmAutoProcess.on('exit', (code, signal) => {
      llmAutoProcess = null;
      if (signal !== 'SIGTERM' && signal !== 'SIGINT') {
        logger.warn(`[LLM-Auto] Process exited (code=${code}). Restarting in 3s…`);
        setTimeout(startLLMAutomation, 3000);
      }
    });

    llmAutoProcess.on('error', (err) => {
      logger.error('[LLM-Auto] Failed to launch:', err);
    });
  });
}

// Start server
async function start() {
  try {
    // Register plugins and routes
    await registerPlugins();
    await registerRoutes();

    // Start listening
    await fastify.listen({
      port: config.server.port,
      host: config.server.host,
    });

    logger.info(`🚀 OLAI Backend running on http://${config.server.host}:${config.server.port}`);

    // Initialize NLP service (run in background)
    setTimeout(async () => {
      try {
        logger.info('🧠 Initializing NLP service...');
        await nlpService.initialize();
        logger.info('✅ NLP service initialized successfully');
      } catch (error) {
        logger.error('Failed to initialize NLP service:', error);
      }
    }, 1000);

    // Collect system information on startup
    setTimeout(async () => {
      try {
        const { cleanupDuplicateSystemInfo } = await import('./scripts/collect-system-info');
        await cleanupDuplicateSystemInfo();
        await collectSystemInfoForAllUsers();
      } catch (error) {
        logger.error('Failed to collect system info on startup:', error);
      }
    }, 2000);

    // Restore active downloads
    setTimeout(async () => {
      try {
        const { modelDownloadService } = await import('./services/model-download.service');
        logger.info('🔄 Restoring active downloads...');
        await modelDownloadService.restoreActiveDownloads();
        logger.info('✅ Active downloads restored successfully');
      } catch (error) {
        logger.error('Failed to restore active downloads:', error);
      }
    }, 3000);

    // Restore active triggers and streaming state
    setTimeout(async () => {
      try {
        const { triggerService } = await import('./services/trigger.service');
        logger.info('🔄 Restoring active triggers...');
        await triggerService.restoreTriggers();
      } catch (error) {
        logger.error('Failed to restore triggers:', error);
      }
    }, 3500);

    // Launch LLM_NOAPI_Automation as a managed child process
    setTimeout(() => startLLMAutomation(), 4000);
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

// Run server
start();
// Auto-reload trigger
