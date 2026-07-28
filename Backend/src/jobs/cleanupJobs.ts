import cron from 'node-cron';
import { prisma } from '../server';

export const initCronJobs = () => {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', async () => {
    try {
      console.log('🔄 Running cleanup jobs...');
      
      // -- 1. MESSAGE CLEANUP --
      const setting = await prisma.appSetting.findUnique({
        where: { key: 'MESSAGE_RETENTION_HOURS' }
      });
      const retentionHours = setting ? parseInt(setting.value, 10) : 24;
      const messageExpirationDate = new Date();
      messageExpirationDate.setHours(messageExpirationDate.getHours() - retentionHours);

      const deletedMessages = await prisma.message.deleteMany({
        where: {
          createdAt: { lt: messageExpirationDate },
          pinnedBySender: false,
          pinnedByReceiver: false
        }
      });
      console.log(`✅ Message cleanup: Deleted ${deletedMessages.count} messages older than ${retentionHours} hours.`);

      // -- 2. NOTICE CLEANUP --
      const deletedNotices = await prisma.notice.deleteMany({
        where: {
          historyExpiresAt: { lt: new Date() },
          pinned: false
        }
      });
      console.log(`✅ Notice cleanup: Deleted ${deletedNotices.count} fully expired notices.`);

    } catch (error) {
      console.error('❌ Error running cleanup jobs:', error);
    }
  });
};
