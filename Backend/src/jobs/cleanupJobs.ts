import cron from 'node-cron';
import { prisma } from '../server';
import fs from 'fs';
import path from 'path';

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

      // First find messages to delete to clean up files
      const messagesToDelete = await prisma.message.findMany({
        where: {
          createdAt: { lt: messageExpirationDate },
          pinnedBySender: false,
          pinnedByReceiver: false
        },
        include: { attachments: true }
      });

      let deletedFiles = 0;
      for (const msg of messagesToDelete) {
        if (msg.attachments && msg.attachments.length > 0) {
          for (const att of msg.attachments) {
            const filePath = path.join(__dirname, '../../', att.fileUrl);
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
              deletedFiles++;
            }
          }
        }
      }

      const deletedMessages = await prisma.message.deleteMany({
        where: { id: { in: messagesToDelete.map(m => m.id) } }
      });
      console.log(`✅ Message cleanup: Deleted ${deletedMessages.count} messages and ${deletedFiles} files older than ${retentionHours} hours.`);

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
