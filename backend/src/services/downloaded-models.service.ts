import { prisma } from '../db/client';
import fs from 'fs';

class DownloadedModelsService {
  async getDownloadedModels(userId: string) {
    const models = await prisma.downloadedModel.findMany({
      where: { userId }
    });

    return models.map((m: any) => ({
      ...m,
      size: Number(m.size)
    }));
  }

  async getDownloadedModel(modelId: string, userId: string) {
    const model = await prisma.downloadedModel.findUnique({
      where: { userId_modelId: { userId, modelId } }
    });

    if (model) {
      return {
        ...model,
        size: Number(model.size)
      };
    }
    return null;
  }

  async deleteDownloadedModel(modelId: string, userId: string) {
    const model = await prisma.downloadedModel.findUnique({
      where: { userId_modelId: { userId, modelId } }
    });

    if (model && model.localPath) {
      if (fs.existsSync(model.localPath)) {
        fs.rmSync(model.localPath, { recursive: true, force: true });
      }
    }

    await prisma.downloadedModel.delete({
      where: { userId_modelId: { userId, modelId } }
    });
  }

  async getStorageStats(userId: string) {
    const models = await prisma.downloadedModel.findMany({
      where: { userId }
    });

    let totalSize = 0;
    let systemModels = 0;
    let userModels = 0;
    let activeModels = 0;

    models.forEach((m: any) => {
      totalSize += Number(m.size);
      if (m.isSystemModel) {
        systemModels++;
      } else {
        userModels++;
      }
      if (m.status === 'active') {
        activeModels++;
      }
    });

    return {
      totalModels: models.length,
      totalSize,
      systemModels,
      userModels,
      activeModels
    };
  }
}

export const downloadedModelsService = new DownloadedModelsService();
