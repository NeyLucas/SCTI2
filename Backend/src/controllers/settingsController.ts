import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Lista configurações pelo array de chaves
export const getSettings = async (req: Request, res: Response) => {
  try {
    const { keys } = req.query; // ex: ?keys=KEY1,KEY2
    
    let where = {};
    if (keys && typeof keys === 'string') {
      const keysArray = keys.split(',').map(k => k.trim());
      where = { key: { in: keysArray } };
    }

    const settings = await prisma.appSetting.findMany({ where });
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Salva/Atualiza múltiplas configurações de uma vez
export const saveSettings = async (req: Request, res: Response) => {
  try {
    const { settings } = req.body; // [{ key: 'X', value: 'Y' }, ...]
    
    if (!Array.isArray(settings)) {
      return res.status(400).json({ error: 'Expected an array of settings' });
    }

    // Faz um upsert para cada configuração
    const upserts = settings.map(s => 
      prisma.appSetting.upsert({
        where: { key: s.key },
        update: { value: s.value },
        create: { key: s.key, value: s.value }
      })
    );

    await prisma.$transaction(upserts);

    res.json({ success: true });
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
