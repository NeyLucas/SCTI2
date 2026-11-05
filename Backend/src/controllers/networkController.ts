import { Request, Response } from 'express';
import { prisma } from '../server';

export const getNetworks = async (req: Request, res: Response) => {
  try {
    const networks = await prisma.networkResource.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(networks);
  } catch (error) {
    console.error('Error fetching networks:', error);
    res.status(500).json({ error: 'Failed to fetch network resources' });
  }
};

export const createNetwork = async (req: Request, res: Response) => {
  try {
    const { name, path, description } = req.body;
    
    if (!name || !path) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const newNetwork = await prisma.networkResource.create({
      data: { name, path, description }
    });

    res.status(201).json(newNetwork);
  } catch (error) {
    console.error('Error creating network:', error);
    res.status(500).json({ error: 'Failed to create network resource' });
  }
};

export const updateNetwork = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, path, description } = req.body;

    const updatedNetwork = await prisma.networkResource.update({
      where: { id },
      data: { name, path, description }
    });

    res.json(updatedNetwork);
  } catch (error) {
    console.error('Error updating network:', error);
    res.status(500).json({ error: 'Failed to update network resource' });
  }
};

export const deleteNetwork = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.networkResource.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting network:', error);
    res.status(500).json({ error: 'Failed to delete network resource' });
  }
};
