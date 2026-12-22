'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  cancelReminder,
  getReminder,
  isNativeApp,
  saveOfflinePlan,
  setReminder,
  type OfflinePlan,
} from '@/lib/native';

const subscribe = () => () => {};

/** iPhone app only: keeps today's plan on the phone and offers a daily reminder. */
export function NativeFeatures({ plan }: { plan: OfflinePlan | null }) {
  const isNative = useSyncExternalStore(subscribe, isNativeApp, () => false);

  useEffect(() => {
    if (isNative && plan) void saveOfflinePlan(plan);
  }, [isNative, plan]);

  return isNative ? <ReminderCard /> : null;
}

function ReminderCard() {
  const t = useTranslations('Native');
  const [time, setTime] = useState('18:00');
  const [active, setActive] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void getReminder().then((saved) => {
      if (!saved) return;
      setActive(saved);
      setTime(saved);
    });
  }, []);

  return (
    <Card className="mt-6">
      <CardContent className="p-6">
        <h2 className="text-lg font-semibold">{t('reminderTitle')}</h2>
        <p className="mt-1 text-sm text-muted" aria-live="polite">
          {active ? t('reminderActive', { time: active }) : t('reminderHint')}
        </p>
        <form
          className="mt-3 flex flex-wrap items-center gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const granted = await setReminder(time, t('notificationTitle'), t('notificationBody'));
            setDenied(!granted);
            if (granted) setActive(time);
          }}
        >
          <Label htmlFor="reminder-time" className="sr-only">
            {t('reminderTime')}
          </Label>
          <Input
            id="reminder-time"
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="max-w-[10rem]"
          />
          <Button type="submit" size="sm">
            {t('reminderSave')}
          </Button>
          {active && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={async () => {
                await cancelReminder();
                setActive(null);
              }}
            >
              {t('reminderOff')}
            </Button>
          )}
        </form>
        {denied && (
          <p role="alert" className="mt-3 text-sm font-semibold text-danger">
            {t('reminderDenied')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
