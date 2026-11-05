import { Request, Response } from 'express';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';

export const getPasswords = async (req: Request, res: Response) => {
  try {
    const passwords = await prisma.password.findMany({
      include: {
        category: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    const decryptedPasswords = passwords.map(pwd => ({
      ...pwd,
      password: decrypt(pwd.password),
    }));

    res.json(decryptedPasswords);
  } catch (error) {
    console.error('Error fetching passwords:', error);
    res.status(500).json({ error: 'Failed to fetch passwords' });
  }
};

export const createPassword = async (req: Request, res: Response) => {
  try {
    const { title, username, password, url, notes, categoryId } = req.body;
    
    if (!title || !password || !categoryId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const newPwd = await prisma.password.create({
      data: {
        title,
        username,
        password: encrypt(password),
        url,
        notes,
        categoryId
      },
      include: { category: true }
    });

    res.status(201).json({
      ...newPwd,
      password: decrypt(newPwd.password)
    });
  } catch (error) {
    console.error('Error creating password:', error);
    res.status(500).json({ error: 'Failed to create password' });
  }
};

export const updatePassword = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { title, username, password, url, notes, categoryId } = req.body;

    const dataToUpdate: any = { title, username, url, notes, categoryId };
    if (password) {
      dataToUpdate.password = encrypt(password);
    }

    const updatedPwd = await prisma.password.update({
      where: { id },
      data: dataToUpdate,
      include: { category: true }
    });

    res.json({
      ...updatedPwd,
      password: decrypt(updatedPwd.password)
    });
  } catch (error) {
    console.error('Error updating password:', error);
    res.status(500).json({ error: 'Failed to update password' });
  }
};

export const deletePassword = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.password.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting password:', error);
    res.status(500).json({ error: 'Failed to delete password' });
  }
};
