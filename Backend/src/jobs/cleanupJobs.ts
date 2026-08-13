import cron from 'node-cron';
import { prisma } from '../server';
import fs from 'fs';
import path from 'path';

export async function runCleanupJobs() {
  try {
    console.log('🔄 Running cleanup jobs for attachments...');
      
      // -- 1. MESSAGE ATTACHMENTS CLEANUP (7 Days) --
      const messageExpirationDate = new Date();
      messageExpirationDate.setDate(messageExpirationDate.getDate() - 7);

      const oldMessages = await prisma.message.findMany({
        where: {
          createdAt: { lt: messageExpirationDate }
        },
        include: { attachments: true }
      });

      let deletedMessageFiles = 0;
      let messageAttachmentsToDeleteIds: string[] = [];
      for (const msg of oldMessages) {
        if (msg.attachments && msg.attachments.length > 0) {
          for (const att of msg.attachments) {
            const filePath = path.join(__dirname, '../../', att.fileUrl);
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
            }
            deletedMessageFiles++;
            messageAttachmentsToDeleteIds.push(att.id);
          }
        }
      }

      if (messageAttachmentsToDeleteIds.length > 0) {
        await prisma.messageAttachment.deleteMany({
          where: { id: { in: messageAttachmentsToDeleteIds } }
        });
      }
      console.log(`✅ Message cleanup: Deleted ${deletedMessageFiles} physical files and DB attachment records for messages older than 7 days.`);

      // -- 2. NOTICE ATTACHMENTS CLEANUP (Expired) --
      const expiredNotices = await prisma.notice.findMany({
        where: {
          expiresAt: { lt: new Date() }
        },
        include: { attachments: true }
      });

      let deletedNoticeFiles = 0;
      let noticeAttachmentsToDeleteIds: string[] = [];
      for (const notice of expiredNotices) {
        if (notice.attachments && notice.attachments.length > 0) {
          for (const att of notice.attachments) {
            const filePath = path.join(__dirname, '../../', att.fileUrl);
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
            }
            deletedNoticeFiles++;
            noticeAttachmentsToDeleteIds.push(att.id);
          }
        }
      }

      if (noticeAttachmentsToDeleteIds.length > 0) {
        await prisma.noticeAttachment.deleteMany({
          where: { id: { in: noticeAttachmentsToDeleteIds } }
        });
      }
      console.log(`✅ Notice cleanup: Deleted ${deletedNoticeFiles} physical files and DB attachment records for expired notices.`);

      // -- 3. TASK ATTACHMENTS CLEANUP (Globally Completed) --
      const completedTasks = await prisma.taskRequest.findMany({
        where: {
          groupCompletedAt: { not: null }
        },
        include: { attachments: true }
      });

      let deletedTaskFiles = 0;
      let taskAttachmentsToDeleteIds: string[] = [];
      for (const task of completedTasks) {
        if (task.attachments && task.attachments.length > 0) {
          for (const att of task.attachments) {
            const filePath = path.join(__dirname, '../../', att.fileUrl);
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
            }
            deletedTaskFiles++;
            taskAttachmentsToDeleteIds.push(att.id);
          }
        }
      }

      if (taskAttachmentsToDeleteIds.length > 0) {
        await prisma.taskAttachment.deleteMany({
          where: { id: { in: taskAttachmentsToDeleteIds } }
        });
      }
      console.log(`✅ Task cleanup: Deleted ${deletedTaskFiles} physical files and DB attachment records for globally completed tasks.`);

  } catch (error) {
    console.error('❌ Error running cleanup jobs:', error);
  }
};

export function initCronJobs() {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', runCleanupJobs);
}
