import { Request, Response } from 'express';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';

export const getWifis = async (req: Request, res: Response) => {
  try {
    const wifis = await prisma.wifi.findMany({
      include: {
        branch: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    // Decrypt passwords for the frontend to show
    const decryptedWifis = wifis.map(wifi => ({
      ...wifi,
      password: decrypt(wifi.password),
    }));

    res.json(decryptedWifis);
  } catch (error) {
    console.error('Error fetching wifis:', error);
    res.status(500).json({ error: 'Failed to fetch wifis' });
  }
};

export const createWifi = async (req: Request, res: Response) => {
  try {
    const { ssid, password, sector, notes, branchId } = req.body;
    
    if (!ssid || !password || !sector || !branchId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const encryptedPassword = encrypt(password);

    const newWifi = await prisma.wifi.create({
      data: {
        ssid,
        password: encryptedPassword,
        sector,
        notes,
        branchId
      },
      include: { branch: true }
    });

    res.status(201).json({
      ...newWifi,
      password: decrypt(newWifi.password)
    });
  } catch (error) {
    console.error('Error creating wifi:', error);
    res.status(500).json({ error: 'Failed to create wifi' });
  }
};

export const updateWifi = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { ssid, password, sector, notes, branchId } = req.body;

    const dataToUpdate: any = { ssid, sector, notes, branchId };

    if (password && password.trim() !== '') {
      dataToUpdate.password = encrypt(password);
    }

    const updatedWifi = await prisma.wifi.update({
      where: { id },
      data: dataToUpdate,
      include: { branch: true }
    });

    res.json({
      ...updatedWifi,
      password: decrypt(updatedWifi.password)
    });
  } catch (error) {
    console.error('Error updating wifi:', error);
    res.status(500).json({ error: 'Failed to update wifi' });
  }
};

export const deleteWifi = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.wifi.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting wifi:', error);
    res.status(500).json({ error: 'Failed to delete wifi' });
  }
};
