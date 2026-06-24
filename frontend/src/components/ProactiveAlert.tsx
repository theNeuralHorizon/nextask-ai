import React from 'react';

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  type: 'danger' | 'warning' | 'info';
  actionLabel?: string;
  category: 'calendar' | 'task' | 'finance' | 'goal';
}

interface ProactiveAlertProps {
  alert: AlertItem;
  onApprove: (id: string) => void;
  onDismiss: (id: string) => void;
}

export const ProactiveAlert: React.FC<ProactiveAlertProps> = ({ alert, onApprove, onDismiss }) => {
  const getBadgeClass = (type: string) => {
    switch (type) {
      case 'danger': return 'alert-badge danger';
      case 'warning': return 'alert-badge warning';
      default: return 'alert-badge info';
    }
  };

  const getIcon = (category: string) => {
    switch (category) {
      case 'calendar': return '📅';
      case 'task': return '📋';
      case 'finance': return '💰';
      case 'goal': return '🎯';
      default: return '🔔';
    }
  };

  return (
    <div className={`glass-card alert-card ${alert.type}`}>
      <div className="card-header-container">
        <span className={getBadgeClass(alert.type)}>
          {alert.type === 'danger' ? '🚨 High Risk' : alert.type === 'warning' ? '⚠️ Warning' : '💡 Suggestion'}
        </span>
        <span style={{ fontSize: '18px' }}>{getIcon(alert.category)}</span>
      </div>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 700 }}>{alert.title}</h3>
        <p className="alert-desc">{alert.description}</p>
      </div>

      <div className="action-row">
        {alert.actionLabel && (
          <button className="btn btn-primary" onClick={() => onApprove(alert.id)}>
            {alert.actionLabel}
          </button>
        )}
        <button className="btn btn-secondary" onClick={() => onDismiss(alert.id)}>
          Dismiss
        </button>
      </div>
    </div>
  );
};
