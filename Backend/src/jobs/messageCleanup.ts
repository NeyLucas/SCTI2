import cron from 'node-cron';
import { prisma } from '../server';

export const initCronJobs = () => {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', async () => {
    try {
      console.log('🔄 Running message cleanup job...');
      
      // Get the retention setting
      const setting = await prisma.appSetting.findUnique({
        where: { key: 'MESSAGE_RETENTION_HOURS' }
      });
      
      const retentionHours = setting ? parseInt(setting.value, 10) : 24; // Default to 24 hours
      
      const expirationDate = new Date();
      expirationDate.setHours(expirationDate.getHours() - retentionHours);

      // Delete messages older than expirationDate AND not pinned by anyone
      const deleted = await prisma.message.deleteMany({
        where: {
          createdAt: {
            lt: expirationDate
          },
          pinnedBySender: false,
          pinnedByReceiver: false
        }
      });

      console.log(`✅ Message cleanup finished. Deleted ${deleted.count} messages older than ${retentionHours} hours.`);
    } catch (error) {
      console.error('❌ Error running message cleanup job:', error);
    }
  });
};
