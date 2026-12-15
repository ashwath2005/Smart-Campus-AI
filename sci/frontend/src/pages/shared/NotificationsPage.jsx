import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';
import { Badge, Button, Card, CardContent, EmptyState, PageHeader } from '../../components/ui';

export function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();

  return (
    <div className="scme-page">
      <PageHeader
        title="Notifications & Wearable Alerts"
        subtitle="Real-time WebSocket notices and priority DND-override dispatches"
        actions={
          unreadCount > 0 && (
            <Button size="sm" variant="outline" icon={<CheckCheck size={14} />} onClick={markAllAsRead}>
              Mark All Read ({unreadCount})
            </Button>
          )
        }
      />

      {notifications.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon={<Bell size={20} />} title="All caught up" description="No notifications at the moment." />
          </CardContent>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifications.map((n) => (
            <Card key={n.id}>
              <CardContent
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: 14 }}>{n.title}</strong>
                    {!n.is_read && <Badge variant="red" dot>New</Badge>}
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{n.message}</p>
                </div>
                {!n.is_read && (
                  <Button variant="outline" size="sm" onClick={() => markAsRead(n.id)}>
                    Mark Read
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
