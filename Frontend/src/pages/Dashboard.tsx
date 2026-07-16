import { MOCK_NOTICES, MOCK_TASKS, MOCK_REMINDERS, MOCK_USERS, MOCK_INVENTORY } from "@/mocks/db";
import { NoticeBoard } from "@/components/dashboard/NoticeBoard";
import { QuickResources } from "@/components/dashboard/QuickResources";
import { QuickMessage } from "@/components/dashboard/QuickMessage";
import { StatsCards } from "@/components/dashboard/StatsCards";

export function Dashboard() {
  const activeNotices = MOCK_NOTICES.filter(n => n.active);
  const totalInventoryItems = MOCK_INVENTORY.reduce((acc, item) => acc + item.quantityAvailable + item.quantityDefective, 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 flex flex-col lg:h-[calc(100vh-6rem)] lg:min-h-[700px]">
      <div className="shrink-0">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-2">Visão geral da infraestrutura e atividades.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 flex-1 xl:min-h-0">
        <NoticeBoard activeNotices={activeNotices} />

        <div className="col-span-12 lg:col-span-5 xl:col-span-3 flex flex-col lg:grid lg:grid-rows-5 gap-5 lg:h-[600px] xl:h-full xl:min-h-0">
          <QuickResources />
          <QuickMessage users={MOCK_USERS} />
        </div>

        <StatsCards 
          tasksCount={MOCK_TASKS.filter(t => t.status !== 'done').length}
          remindersCount={MOCK_REMINDERS.filter(r => !r.done).length}
          articlesCount={42}
          inventoryCount={totalInventoryItems}
        />
      </div>
    </div>
  );
}
