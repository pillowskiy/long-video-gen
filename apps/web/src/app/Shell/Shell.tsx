import { Menu } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { Button } from '#shared/ui/Button/index.ts';
import { Dialog, DialogContent, DialogTrigger } from '#shared/ui/Dialog/index.ts';

import { Navigation } from './Navigation.tsx';
import { Wordmark } from './Wordmark.tsx';

/** The frame of every page: navigation in a sidebar on wide screens, behind a menu on phones. */
export function Shell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-sidebar">
      <aside className="fixed inset-y-0 left-0 hidden w-sidebar flex-col gap-6 border-r border-border px-3 pt-6 pb-4 lg:flex">
        <div className="px-3">
          <Wordmark />
        </div>
        <Navigation />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
        <Wordmark />
        <Dialog open={menu} onOpenChange={setMenu}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Menu">
              <Menu />
            </Button>
          </DialogTrigger>
          <DialogContent side="left" title={<Wordmark />}>
            <Navigation onNavigate={() => setMenu(false)} />
          </DialogContent>
        </Dialog>
      </header>

      <main className="min-w-0">{children}</main>
    </div>
  );
}
