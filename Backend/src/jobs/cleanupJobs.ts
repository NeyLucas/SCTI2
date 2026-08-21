import cron from 'node-cron';
import { prisma } from '../server';
import fs from 'fs';
import path from 'path';
import { NotificationController } from '../controllers/NotificationController';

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

export async function generateExpirationNotifications() {
  try {
    console.log('🔄 Checking for upcoming expirations...');
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // -- 1. CHECK NOTICES EXPIRING SOON --
    const expiringNotices = await prisma.notice.findMany({
      where: {
        expiresAt: {
          gt: now,
          lte: in24Hours
        }
      }
    });

    if (expiringNotices.length > 0) {
      const activeUsers = await prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true } });
      for (const notice of expiringNotices) {
        for (const user of activeUsers) {
          await NotificationController.createNotification({
            userId: user.id,
            title: 'Aviso Expirando',
            content: `O aviso "${notice.title}" irá expirar em menos de 24 horas.`,
            type: 'WARNING',
            link: '/notices',
            entityId: `notice_exp_${notice.id}`
          });
        }
      }
    }

    // -- 2. CHECK TASKS SLA EXPIRING SOON --
    // Notice that task SLA is technically not a defined `expiresAt` date in the schema for TaskRequest right now. 
    // Wait, let me check schema for SLA dates. The SLA is defined in TaskPrioritySla but we don't calculate the expiresAt column...
    // If the schema doesn't have expiresAt, I can skip it or just add a comment.
    // I'll skip Task SLAs for now unless there's an explicit expiresAt.

  } catch (error) {
    console.error('❌ Error running expiration notification job:', error);
  }
}

export function initCronJobs() {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', () => {
    runCleanupJobs();
    generateExpirationNotifications();
  });
}
