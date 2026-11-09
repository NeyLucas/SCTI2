import { prisma } from '../server';

/**
 * Recalcula os saldos de itens de inventário garantindo coerência:
 * - qtyInUse é a soma de (quantity - returnedQuantity) de todas as alocações em aberto.
 * - qtyTotal = qtyAvailable + qtyDefective + qtyInUse.
 */
export const recalculateAllInventory = async () => {
  try {
    const allocations = await prisma.inventoryAllocation.findMany({
      where: {
        status: { in: ['IN_USE', 'PARTIALLY_RETURNED'] }
      },
      select: {
        itemId: true,
        quantity: true,
        returnedQuantity: true
      }
    });

    const inUseByItem: Record<string, number> = {};
    for (const alloc of allocations) {
      const pending = Math.max(0, alloc.quantity - alloc.returnedQuantity);
      inUseByItem[alloc.itemId] = (inUseByItem[alloc.itemId] || 0) + pending;
    }

    const items = await prisma.inventoryItem.findMany();
    for (const item of items) {
      const correctInUse = inUseByItem[item.id] || 0;
      const correctTotal = item.qtyAvailable + item.qtyDefective + correctInUse;
      if (item.qtyInUse !== correctInUse || item.qtyTotal !== correctTotal) {
        await prisma.inventoryItem.update({
          where: { id: item.id },
          data: {
            qtyInUse: correctInUse,
            qtyTotal: correctTotal
          }
        });
      }
    }
  } catch (error) {
    console.error('Error in recalculateAllInventory:', error);
  }
};
