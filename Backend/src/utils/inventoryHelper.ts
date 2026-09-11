import { prisma } from '../server';

export const handleDeviceInventoryOnCreate = async (
  categoryKey: 'INVENTORY_CATEGORY_MOBILE' | 'INVENTORY_CATEGORY_TABLET' | 'INVENTORY_CATEGORY_COLLECTOR' | 'INVENTORY_CATEGORY_NOTEBOOK' | 'INVENTORY_CATEGORY_PC',
  itemName: string,
  isDefective: boolean
) => {
  try {
    const setting = await prisma.appSetting.findUnique({ where: { key: categoryKey } });
    if (!setting || !setting.value || setting.value === 'none') return;

    const item = await prisma.inventoryItem.findFirst({
      where: { categoryId: setting.value, name: itemName }
    });
    if (!item) return;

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
  } catch (error) {
    console.error('Error in handleDeviceInventoryOnCreate:', error);
  }
};

export const handleDeviceInventoryOnDelete = async (
  categoryKey: 'INVENTORY_CATEGORY_MOBILE' | 'INVENTORY_CATEGORY_TABLET' | 'INVENTORY_CATEGORY_COLLECTOR' | 'INVENTORY_CATEGORY_NOTEBOOK' | 'INVENTORY_CATEGORY_PC',
  itemName: string,
  isDefective: boolean
) => {
  try {
    const setting = await prisma.appSetting.findUnique({ where: { key: categoryKey } });
    if (!setting || !setting.value || setting.value === 'none') return;

    const item = await prisma.inventoryItem.findFirst({
      where: { categoryId: setting.value, name: itemName }
    });
    if (!item) return;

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
