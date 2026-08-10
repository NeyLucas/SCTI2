import { Request, Response } from 'express';
import { prisma } from '../server';
import { z } from 'zod';

const updateSettingsSchema = z.object({
  key: z.string(),
  value: z.string(),
});

export const getSettings = async (req: Request, res: Response) => {
  try {
    const settings = await prisma.appSetting.findMany();
    
    // Transform into a key-value object for easier consumption on frontend
    const settingsMap: Record<string, any> = {};
    settings.forEach(setting => {
      try {
        // Try parsing JSON if possible (for RBAC_MATRIX)
        settingsMap[setting.key] = JSON.parse(setting.value);
      } catch {
        settingsMap[setting.key] = setting.value;
      }
    });

    return res.json({ settings: settingsMap });
  } catch (error) {
    console.error("Error fetching settings:", error);
    return res.status(500).json({ error: 'Erro ao buscar configurações.' });
  }
};

export const updateSetting = async (req: Request, res: Response) => {
  try {
    const { key, value } = updateSettingsSchema.parse(req.body);

    const setting = await prisma.appSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });

    return res.json({ message: 'Configuração salva com sucesso', setting });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Dados inválidos.', details: error.errors });
    }
    console.error("Error updating setting:", error);
    return res.status(500).json({ error: 'Erro interno ao salvar configuração.' });
  }
};
