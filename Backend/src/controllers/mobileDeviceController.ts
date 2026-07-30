import { Request, Response } from 'express';
import { MobileType } from '@prisma/client';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';
import { recalculateMobileInventory } from '../utils/inventoryHelper';



export const getMobiles = async (req: Request, res: Response) => {
  try {
    const mobiles = await prisma.mobileDevice.findMany({
      include: { branch: true },
      orderBy: { name: 'asc' }
    });

    const decryptedMobiles = mobiles.map(m => ({
      ...m,
      emailPassword: m.emailPassword ? decrypt(m.emailPassword) : null
    }));

    res.json(decryptedMobiles);
  } catch (error) {
    console.error('Error fetching mobiles:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createMobile = async (req: Request, res: Response) => {
  try {
    const { name, type, userName, rca, email, emailPassword, number, isDefective, branchId } = req.body;
    
    if (!name || !type || !branchId || !userName || !email || !emailPassword) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    let encryptedPassword = null;
    if (emailPassword && emailPassword.trim() !== '') {
      encryptedPassword = encrypt(emailPassword);
    }

    const newMobile = await prisma.mobileDevice.create({
      data: {
        name,
        type: type as MobileType,
        userName, rca,
        email,
        emailPassword: encryptedPassword as string,
        number,
        isDefective: isDefective || false,
        branchId
      },
      include: { branch: true }
    });

    // Recalcular inventário em background
    recalculateMobileInventory(type as MobileType);

    res.status(201).json(newMobile);
  } catch (error) {
    console.error('Error creating mobile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateMobile = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, type, userName, rca, email, emailPassword, number, isDefective, branchId } = req.body;

    const dataToUpdate: any = { name, type, userName, rca, email, number, isDefective, branchId };

    if (emailPassword && emailPassword.trim() !== '') {
      dataToUpdate.emailPassword = encrypt(emailPassword);
    }

    const updated = await prisma.mobileDevice.update({
      where: { id },
      data: dataToUpdate,
      include: { branch: true }
    });

    // Recalcular inventário em background
    recalculateMobileInventory(type as MobileType);

    res.json(updated);
  } catch (error) {
    console.error('Error updating mobile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteMobile = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    
    // Pegar o tipo antes de deletar para poder recalcular
    const mobile = await prisma.mobileDevice.findUnique({ where: { id } });
    if (!mobile) return res.status(404).json({ error: 'Not found' });

    await prisma.mobileDevice.delete({
      where: { id }
    });

    // Recalcular inventário em background
    recalculateMobileInventory(mobile.type);

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting mobile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
