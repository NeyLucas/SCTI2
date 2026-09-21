import { Request, Response } from 'express';
import { prisma } from '../server';

export const getIps = async (req: Request, res: Response) => {
  try {
    const ips = await prisma.ipAddress.findMany({
      include: {
        branch: true,
        type: true,
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(ips);
  } catch (error) {
    console.error('Error fetching IPs:', error);
    res.status(500).json({ error: 'Failed to fetch IPs' });
  }
};

import { isValidIp, isValidMac } from '../utils/validators';

export const createIp = async (req: Request, res: Response) => {
  try {
    const { ip, device, macAddress, branchId, typeId, typeName } = req.body;
    let finalTypeId = typeId;
    if (!finalTypeId && typeName) {
      const type = await prisma.ipType.create({ data: { name: typeName.trim() } });
      finalTypeId = type.id;
    }
    
    if (!ip || !device || !branchId || !finalTypeId) {
      return res.status(400).json({ error: 'Campos obrigatórios: IP, Dispositivo, Filial e Tipo.' });
    }

    if (!isValidIp(ip)) {
      return res.status(400).json({ error: 'Endereço IPv4 inválido. O formato deve ser X.X.X.X com octetos de 0 a 255.' });
    }

    if (macAddress && !isValidMac(macAddress)) {
      return res.status(400).json({ error: 'MAC Address inválido. O formato deve ser AA:BB:CC:DD:EE:FF.' });
    }

    const newIp = await prisma.ipAddress.create({
      data: {
        ip: ip.trim(),
        device: device.trim(),
        macAddress: macAddress ? macAddress.trim().toUpperCase() : null,
        branchId,
        typeId: finalTypeId
      },
      include: { branch: true, type: true }
    });

    res.status(201).json(newIp);
  } catch (error: any) {
    console.error('Error creating IP:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Este endereço IP já está cadastrado.' });
    }
    res.status(500).json({ error: 'Failed to create IP' });
  }
};

export const updateIp = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { ip, device, macAddress, branchId, typeId } = req.body;

    if (ip && !isValidIp(ip)) {
      return res.status(400).json({ error: 'Endereço IPv4 inválido. O formato deve ser X.X.X.X com octetos de 0 a 255.' });
    }

    if (macAddress && !isValidMac(macAddress)) {
      return res.status(400).json({ error: 'MAC Address inválido. O formato deve ser AA:BB:CC:DD:EE:FF.' });
    }

    const updatedIp = await prisma.ipAddress.update({
      where: { id },
      data: {
        ip: ip ? ip.trim() : undefined,
        device: device ? device.trim() : undefined,
        macAddress: macAddress !== undefined ? (macAddress ? macAddress.trim().toUpperCase() : null) : undefined,
        branchId,
        typeId
      },
      include: { branch: true, type: true }
    });

    res.json(updatedIp);
  } catch (error: any) {
    console.error('Error updating IP:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Este endereço IP já está cadastrado.' });
    }
    res.status(500).json({ error: 'Failed to update IP' });
  }
};

export const deleteIp = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.ipAddress.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting IP:', error);
    res.status(500).json({ error: 'Failed to delete IP' });
  }
};
