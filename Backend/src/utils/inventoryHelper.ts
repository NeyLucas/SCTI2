import { prisma } from '../server';
import { generateAuthCode } from '../controllers/termController';
import { parseLocalDate } from './dateHelper';

export interface DeviceAllocationOptions {
  recipientName: string;
  branchId: string;
  userId: string;
  deviceId?: string;
  deviceType?: 'CELULAR' | 'TABLET' | 'NOTEBOOK' | 'PC' | 'COLLECTOR';
  checkoutDate?: string | Date;
  termData?: {
    generateTerm?: boolean;
    cpf?: string;
    role?: string;
    sector?: string;
    email?: string;
    phone?: string;
    serialOrImei?: string;
    deviceValue?: number;
    chipNumber?: string;
    deviceEmail?: string;
    accessories?: string[];
    deliveryCondition?: string;
    deliveryDate?: string | Date;
    expectedReturnDate?: string | Date;
    notes?: string;
  };
}

export interface DeviceReturnOptions {
  deviceId?: string;
  recipientName?: string;
  userId?: string;
  returnCondition?: string;
  returnDate?: string | Date;
}

export const handleDeviceInventoryOnCreate = async (
  categoryKey: 'INVENTORY_CATEGORY_MOBILE' | 'INVENTORY_CATEGORY_TABLET' | 'INVENTORY_CATEGORY_COLLECTOR' | 'INVENTORY_CATEGORY_NOTEBOOK' | 'INVENTORY_CATEGORY_PC',
  itemName: string,
  isDefective: boolean,
  options?: DeviceAllocationOptions
) => {
  try {
    const setting = await prisma.appSetting.findUnique({ where: { key: categoryKey } });
    let item = null;
    if (setting && setting.value && setting.value !== 'none') {
      item = await prisma.inventoryItem.findFirst({
        where: { categoryId: setting.value, name: itemName }
      });
    }

    let allocation = null;
    const checkoutDate = parseLocalDate(options?.termData?.deliveryDate || options?.checkoutDate);

    // Se o item existir no catálogo do inventário, atualiza os saldos e cria a alocação
    if (item) {
      if (isDefective) {
        const newDefective = Math.max(0, item.qtyDefective - 1);
        const newInUse = item.qtyInUse + 1;
        const newTotal = item.qtyAvailable + newDefective + newInUse;
        await prisma.inventoryItem.update({
          where: { id: item.id },
          data: { qtyDefective: newDefective, qtyInUse: newInUse, qtyTotal: newTotal }
        });
      } else {
        const newAvailable = Math.max(0, item.qtyAvailable - 1);
        const newInUse = item.qtyInUse + 1;
        const newTotal = newAvailable + item.qtyDefective + newInUse;
        await prisma.inventoryItem.update({
          where: { id: item.id },
          data: { qtyAvailable: newAvailable, qtyInUse: newInUse, qtyTotal: newTotal }
        });
      }

      if (options && options.recipientName && options.userId) {
        allocation = await prisma.inventoryAllocation.create({
          data: {
            itemId: item.id,
            userId: options.userId,
            quantity: 1,
            recipient: options.recipientName.trim(),
            branchId: options.branchId || null,
            checkoutDate,
            status: 'IN_USE',
            isDefective,
            notes: options.termData?.notes || `Alocado via Controle (${options.deviceType || categoryKey.replace('INVENTORY_CATEGORY_', '')})`
          }
        });
      }
    }

    // Fallback: Cria Termo de Responsabilidade vinculado mesmo se o item NÃO existir no catálogo do inventário
    if (options && options.recipientName && options.userId && options.termData && options.termData.generateTerm) {
      const authCode = generateAuthCode();
      const cleanCpf = String(options.termData.cpf || '').replace(/\D/g, '');

      await prisma.responsibilityTerm.create({
        data: {
          authCode,
          category: options.deviceType || categoryKey.replace('INVENTORY_CATEGORY_', ''),
          recipientName: options.recipientName.trim(),
          recipientCpf: cleanCpf,
          recipientRole: options.termData.role?.trim() || null,
          recipientSector: options.termData.sector?.trim() || null,
          recipientEmail: options.termData.email?.trim() || null,
          recipientPhone: options.termData.phone?.trim() || null,
          deviceName: itemName.trim(),
          serialOrImei: options.termData.serialOrImei?.trim() || 'N/A',
          deviceValue: options.termData.deviceValue ? Number(options.termData.deviceValue) : null,
          chipNumber: options.termData.chipNumber?.trim() || null,
          deviceEmail: options.termData.deviceEmail?.trim() || null,
          accessories: Array.isArray(options.termData.accessories) ? options.termData.accessories : [],
          deliveryCondition: options.termData.deliveryCondition?.trim() || 'Bom estado',
          deliveryDate: checkoutDate,
          expectedReturnDate: options.termData.expectedReturnDate ? parseLocalDate(options.termData.expectedReturnDate) : null,
          notes: options.termData.notes?.trim() || null,
          branchId: options.branchId,
          technicianId: options.userId,
          allocationId: allocation ? allocation.id : null,
          mobileDeviceId: (options.deviceType === 'CELULAR' || options.deviceType === 'TABLET') ? options.deviceId : null,
          notebookId: (options.deviceType === 'NOTEBOOK' || options.deviceType === 'PC') ? options.deviceId : null,
          dataCollectorId: options.deviceType === 'COLLECTOR' ? options.deviceId : null,
          status: 'ACTIVE',
        }
      });
    }
  } catch (error) {
    console.error('Error in handleDeviceInventoryOnCreate:', error);
  }
};

export const handleDeviceInventoryOnDelete = async (
  categoryKey: 'INVENTORY_CATEGORY_MOBILE' | 'INVENTORY_CATEGORY_TABLET' | 'INVENTORY_CATEGORY_COLLECTOR' | 'INVENTORY_CATEGORY_NOTEBOOK' | 'INVENTORY_CATEGORY_PC',
  itemName: string,
  isDefective: boolean,
  options?: DeviceReturnOptions
) => {
  try {
    const returnDate = options?.returnDate ? parseLocalDate(options.returnDate) : new Date();
    const returnCondition = options?.returnCondition || (isDefective ? 'Devolvido com avaria' : 'Devolvido em bom estado');

    const setting = await prisma.appSetting.findUnique({ where: { key: categoryKey } });
    let item = null;
    if (setting && setting.value && setting.value !== 'none') {
      item = await prisma.inventoryItem.findFirst({
        where: { categoryId: setting.value, name: itemName }
      });
    }

    if (item) {
      if (isDefective) {
        const newDefective = item.qtyDefective + 1;
        const newInUse = Math.max(0, item.qtyInUse - 1);
        const newTotal = item.qtyAvailable + newDefective + newInUse;
        await prisma.inventoryItem.update({
          where: { id: item.id },
          data: { qtyDefective: newDefective, qtyInUse: newInUse, qtyTotal: newTotal }
        });
      } else {
        const newAvailable = item.qtyAvailable + 1;
        const newInUse = Math.max(0, item.qtyInUse - 1);
        const newTotal = newAvailable + item.qtyDefective + newInUse;
        await prisma.inventoryItem.update({
          where: { id: item.id },
          data: { qtyAvailable: newAvailable, qtyInUse: newInUse, qtyTotal: newTotal }
        });
      }

      // 1. Localiza alocação em uso vinculada no Inventário
      const allocation = await prisma.inventoryAllocation.findFirst({
        where: {
          itemId: item.id,
          status: 'IN_USE',
          ...(options?.recipientName ? { recipient: options.recipientName } : {})
        },
        include: { term: true }
      });

      if (allocation) {
        await prisma.inventoryAllocation.update({
          where: { id: allocation.id },
          data: {
            status: 'RETURNED',
            returnDate,
            returnedQuantity: allocation.quantity,
            returnedByUserId: options?.userId || null,
          }
        });

        if (allocation.term && allocation.term.status === 'ACTIVE') {
          await prisma.responsibilityTerm.update({
            where: { id: allocation.term.id },
            data: {
              status: 'RETURNED',
              returnDate,
              returnCondition,
            }
          });
        }
      }
    }

    // 2. Se houver termo vinculado diretamente pelo ID do dispositivo, atualiza para devolvido (mesmo sem item no inventário)
    if (options?.deviceId) {
      await prisma.responsibilityTerm.updateMany({
        where: {
          status: 'ACTIVE',
          OR: [
            { mobileDeviceId: options.deviceId },
            { notebookId: options.deviceId },
            { dataCollectorId: options.deviceId }
          ]
        },
        data: {
          status: 'RETURNED',
          returnDate,
          returnCondition,
        }
      });
    }
  } catch (error) {
    console.error('Error in handleDeviceInventoryOnDelete:', error);
  }
};

export const handleDeviceInventoryOnUpdate = async (
  categoryKey: 'INVENTORY_CATEGORY_MOBILE' | 'INVENTORY_CATEGORY_TABLET' | 'INVENTORY_CATEGORY_COLLECTOR' | 'INVENTORY_CATEGORY_NOTEBOOK' | 'INVENTORY_CATEGORY_PC',
  oldName: string,
  newName: string,
  oldIsDefective: boolean,
  newIsDefective: boolean
) => {
  try {
    if (oldName !== newName || oldIsDefective !== newIsDefective) {
      await handleDeviceInventoryOnDelete(categoryKey, oldName, oldIsDefective);
      await handleDeviceInventoryOnCreate(categoryKey, newName, newIsDefective);
    }
  } catch (error) {
    console.error('Error in handleDeviceInventoryOnUpdate:', error);
  }
};

export const recalculateMobileInventory = async (type: 'CELULAR' | 'TABLET') => {
  try {
    const settingKey = type === 'CELULAR' ? 'INVENTORY_CATEGORY_MOBILE' : 'INVENTORY_CATEGORY_TABLET';
    const setting = await prisma.appSetting.findUnique({ where: { key: settingKey } });
    if (!setting || !setting.value || setting.value === 'none') return;

    const items = await prisma.inventoryItem.findMany({
      where: { categoryId: setting.value }
    });

    for (const item of items) {
      const inUseCount = await prisma.mobileDevice.count({
        where: { type, name: item.name }
      });
      const total = item.qtyAvailable + item.qtyDefective + inUseCount;
      await prisma.inventoryItem.update({
        where: { id: item.id },
        data: {
          qtyInUse: inUseCount,
          qtyTotal: total
        }
      });
    }
  } catch (error) {
    console.error(`Error recalculating inventory for ${type}:`, error);
  }
};

export const recalculateCollectorInventory = async () => {
  try {
    const setting = await prisma.appSetting.findUnique({ where: { key: 'INVENTORY_CATEGORY_COLLECTOR' } });
    if (!setting || !setting.value || setting.value === 'none') return;

    const items = await prisma.inventoryItem.findMany({
      where: { categoryId: setting.value }
    });

    for (const item of items) {
      const inUseCount = await prisma.dataCollector.count({
        where: { name: item.name }
      });
      const total = item.qtyAvailable + item.qtyDefective + inUseCount;
      await prisma.inventoryItem.update({
        where: { id: item.id },
        data: {
          qtyInUse: inUseCount,
          qtyTotal: total
        }
      });
    }
  } catch (error) {
    console.error(`Error recalculating inventory for Collectors:`, error);
  }
};

export const recalculateComputerInventory = async (type: 'NOTEBOOK' | 'PC') => {
  try {
    const key = type === 'NOTEBOOK' ? 'INVENTORY_CATEGORY_NOTEBOOK' : 'INVENTORY_CATEGORY_PC';
    const setting = await prisma.appSetting.findUnique({ where: { key } });
    if (!setting || !setting.value || setting.value === 'none') return;

    const items = await prisma.inventoryItem.findMany({
      where: { categoryId: setting.value }
    });

    for (const item of items) {
      const inUseCount = await prisma.notebook.count({
        where: { name: item.name, type }
      });
      const total = item.qtyAvailable + item.qtyDefective + inUseCount;
      await prisma.inventoryItem.update({
        where: { id: item.id },
        data: {
          qtyInUse: inUseCount,
          qtyTotal: total
        }
      });
    }
  } catch (error) {
    console.error(`Error recalculating inventory for ComputerType ${type}:`, error);
  }
};

export const recalculateAllInventory = async () => {
  await recalculateMobileInventory('CELULAR');
  await recalculateMobileInventory('TABLET');
  await recalculateCollectorInventory();
  await recalculateComputerInventory('NOTEBOOK');
  await recalculateComputerInventory('PC');
};
