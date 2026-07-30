import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const recalculateMobileInventory = async (type: 'CELULAR' | 'TABLET') => {
  try {
    // 1. Encontrar a categoria configurada no AppSetting
    const settingKey = type === 'CELULAR' ? 'INVENTORY_CATEGORY_MOBILE' : 'INVENTORY_CATEGORY_TABLET';
    const setting = await prisma.appSetting.findUnique({ where: { key: settingKey } });
    
    if (!setting || !setting.value) return; // Nenhuma categoria vinculada

    const categoryId = setting.value;

    // 2. Encontrar o primeiro item de inventário dessa categoria
    const item = await prisma.inventoryItem.findFirst({
      where: { categoryId }
    });

    if (!item) return; // Nenhum item cadastrado com essa categoria

    // 3. Contar os dispositivos
    const inUseCount = await prisma.mobileDevice.count({
      where: { type, isDefective: false }
    });

    const defectiveCount = await prisma.mobileDevice.count({
      where: { type, isDefective: true }
    });

    // 4. Atualizar o item
    const available = Math.max(0, item.qtyTotal - inUseCount - defectiveCount);

    await prisma.inventoryItem.update({
      where: { id: item.id },
      data: {
        qtyInUse: inUseCount,
        qtyDefective: defectiveCount,
        qtyAvailable: available
      }
    });

  } catch (error) {
    console.error(`Error recalculating inventory for ${type}:`, error);
  }
};

export const recalculateCollectorInventory = async () => {
  try {
    // 1. Encontrar a categoria configurada no AppSetting
    const setting = await prisma.appSetting.findUnique({ where: { key: 'INVENTORY_CATEGORY_COLLECTOR' } });
    
    if (!setting || !setting.value) return; 

    const categoryId = setting.value;

    // 2. Encontrar o primeiro item de inventário dessa categoria
    const item = await prisma.inventoryItem.findFirst({
      where: { categoryId }
    });

    if (!item) return;

    // 3. Contar os coletores
    const inUseCount = await prisma.dataCollector.count({
      where: { isDefective: false }
    });

    const defectiveCount = await prisma.dataCollector.count({
      where: { isDefective: true }
    });

    // 4. Atualizar o item
    const available = Math.max(0, item.qtyTotal - inUseCount - defectiveCount);

    await prisma.inventoryItem.update({
      where: { id: item.id },
      data: {
        qtyInUse: inUseCount,
        qtyDefective: defectiveCount,
        qtyAvailable: available
      }
    });

  } catch (error) {
    console.error(`Error recalculating inventory for Collectors:`, error);
  }
};
