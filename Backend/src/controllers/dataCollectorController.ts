import { Request, Response } from 'express';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';
import { recalculateCollectorInventory } from '../utils/inventoryHelper';



export const getCollectors = async (req: Request, res: Response) => {
  try {
    const collectors = await prisma.dataCollector.findMany({
      include: { branch: true },
      orderBy: { name: 'asc' }
    });

    const decryptedCollectors = collectors.map(c => ({
      ...c,
      emailPassword: c.emailPassword ? decrypt(c.emailPassword) : null
    }));

    res.json(decryptedCollectors);
  } catch (error) {
    console.error('Error fetching collectors:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createCollector = async (req: Request, res: Response) => {
  try {
    const { name, remoteUser, email, emailPassword, isDefective, branchId } = req.body;
    
    if (!name || !branchId || !remoteUser || !email || !emailPassword) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    let encryptedPassword = null;
    if (emailPassword && emailPassword.trim() !== '') {
      encryptedPassword = encrypt(emailPassword);
    }

    const newCollector = await prisma.dataCollector.create({
      data: {
        name,
        remoteUser,
        email,
        emailPassword: encryptedPassword as string,
        isDefective: isDefective || false,
        branchId
      },
      include: { branch: true }
    });

    recalculateCollectorInventory();

    res.status(201).json(newCollector);
  } catch (error) {
    console.error('Error creating collector:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateCollector = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, remoteUser, email, emailPassword, isDefective, branchId } = req.body;

    const dataToUpdate: any = { name, remoteUser, email, isDefective, branchId };

    if (emailPassword && emailPassword.trim() !== '') {
      dataToUpdate.emailPassword = encrypt(emailPassword);
    }

    const updated = await prisma.dataCollector.update({
      where: { id },
      data: dataToUpdate,
      include: { branch: true }
    });

    recalculateCollectorInventory();

    res.json(updated);
  } catch (error) {
    console.error('Error updating collector:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteCollector = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    
    await prisma.dataCollector.delete({
      where: { id }
    });

    recalculateCollectorInventory();

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting collector:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
