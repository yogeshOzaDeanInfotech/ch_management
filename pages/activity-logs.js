import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ProtectedPage from '../components/layout/ProtectedPage';
import DataTable from '../components/common/DataTable';
import { Badge } from '../components/ui/badge';
import {
  Activity,
  User,
  Building2,
  Receipt,
  Briefcase,
  Calendar,
  Clock,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  LogIn,
  LogOut as LogOutIcon,
  Shield,
} from 'lucide-react';
import { formatDateTime } from '../lib/utils';

const fetchActivityLogs = async (params = {}) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      queryParams.append(key, value);
    }
  });
  const response = await fetch(`/api/activity-logs?${queryParams}`);
  if (!response.ok) throw new Error('Failed to fetch activity logs');
  return response.json();
};

const getActionIcon = action => {
  switch (action) {
    case 'CREATE':
      return Plus;
    case 'UPDATE':
      return Edit;
    case 'DELETE':
      return Trash2;
    case 'LOGIN':
      return LogIn;
    case 'LOGOUT':
      return LogOutIcon;
    default:
      return Activity;
  }
};

const getActionColor = action => {
  switch (action) {
    case 'CREATE':
      return 'bg-green-50 text-green-700 border-green-200';
    case 'UPDATE':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'DELETE':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'LOGIN':
      return 'bg-yellow-50 text-yellow-700 border-yellow-200';
    case 'LOGOUT':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    default:
      return 'bg-gray-50 text-gray-700 border-gray-200';
  }
};

const getEntityIcon = entityType => {
  switch (entityType) {
    case 'DEPARTMENT':
      return Building2;
    case 'STUDENT':
      return User;
    case 'CHEQUE':
      return Receipt;
    case 'SERVICE_PROVIDER':
      return Briefcase;
    case 'AUTH':
      return Shield;
    default:
      return Activity;
  }
};

const getEntityColor = entityType => {
  switch (entityType) {
    case 'DEPARTMENT':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'STUDENT':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'CHEQUE':
      return 'bg-green-50 text-green-700 border-green-200';
    case 'SERVICE_PROVIDER':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'AUTH':
      return 'bg-yellow-50 text-yellow-700 border-yellow-200';
    default:
      return 'bg-gray-50 text-gray-700 border-gray-200';
  }
};

export default function ActivityLogs() {
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [filters, setFilters] = useState({ search: '' });
  const [paginationState, setPaginationState] = useState({ page: 1, pageSize: 20 });

  const { data: logsData, isLoading, refetch } = useQuery({
    queryKey: ['activity-logs', filters, paginationState],
    queryFn: () => fetchActivityLogs({ ...filters, ...paginationState }),
    placeholderData: prev => prev,
  });

  const handleRefresh = () => {
    refetch();
  };

  const columns = [
    {
      header: 'Action',
      key: 'action',
      render: log => {
        const ActionIcon = getActionIcon(log.action);
        return (
          <div className="flex items-center gap-2">
            <ActionIcon className="h-4 w-4 text-gray-500" />
            <Badge className={getActionColor(log.action)}>{log.action}</Badge>
          </div>
        );
      },
    },
    {
      header: 'Entity',
      key: 'entityType',
      render: log => {
        const EntityIcon = getEntityIcon(log.entityType);
        return (
          <div className="flex items-center gap-2">
            <EntityIcon className="h-4 w-4 text-gray-500" />
            <Badge className={getEntityColor(log.entityType)}>{log.entityType}</Badge>
          </div>
        );
      },
    },
    {
      header: 'Details',
      key: 'details',
      render: log => {
        let details = 'No details available';
        if (log.entityType === 'AUTH') {
          if (log.action === 'LOGIN') details = 'User logged in';
          else if (log.action === 'LOGOUT') details = 'User logged out';
        } else if (log.details) {
          try {
            const parsedDetails = JSON.parse(log.details);
            if (parsedDetails.name) {
              details = parsedDetails.name;
            } else if (parsedDetails.chequeNo) {
              details = `Cheque: ${parsedDetails.chequeNo}`;
            } else if (parsedDetails.action) {
              details = parsedDetails.action;
            }
          } catch (e) {
            details = log.details;
          }
        }
        return (
          <div className="max-w-xs truncate" title={details}>
            {details}
          </div>
        );
      },
    },
    {
      header: 'User',
      key: 'admin',
      render: log => (
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-gray-500" />
          <div>
            <div className="font-medium text-gray-900">{log.admin?.name || 'Unknown User'}</div>
            <div className="text-sm text-gray-500">{log.admin?.email || 'No email'}</div>
          </div>
        </div>
      ),
    },
    {
      header: 'Timestamp',
      key: 'timestamp',
      render: log => (
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-sm font-medium text-gray-900">{formatDateTime(log.timestamp)}</div>
            <div className="text-xs text-gray-500">
              {Math.floor((new Date() - new Date(log.timestamp)) / (1000 * 60 * 60 * 24))} days ago
            </div>
          </div>
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <ProtectedPage>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage>
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-indigo-50">
        <div className="container mx-auto px-4 py-8">
          <DataTable
            title="Activity Logs"
            description="Track all user actions and system activities"
            data={logsData?.activityLogs || []}
            columns={columns}
            onRefresh={handleRefresh}
            loading={isLoading}
            searchable={true}
            onSearchChange={value => {
              setFilters(prev => ({ ...prev, search: value }));
              setPaginationState(prev => ({ ...prev, page: 1 }));
            }}
            sortable={true}
            paginated={true}
            pagination={logsData?.pagination}
            onPageChange={page => setPaginationState(prev => ({ ...prev, page }))}
            onPageSizeChange={pageSize => setPaginationState({ page: 1, pageSize })}
            emptyMessage="No activity logs found. Activity logs will appear here as users perform actions."
            className="shadow-xl"
          />
        </div>
      </div>
    </ProtectedPage>
  );
}
