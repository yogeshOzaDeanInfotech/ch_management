import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import ProtectedPage from '../../components/layout/ProtectedPage';
import DataTable from '../../components/common/DataTable';
import { FormDialog, ConfirmDialog } from '../../components/forms/enhanced-dialog';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { toast } from 'react-toastify';

export default function UserManagement() {
  const { data: session } = useSession();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0, itemsPerPage: 10 });
  const [filters, setFilters] = useState({ search: '' });
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingUser, setViewingUser] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    if (session?.user?.role === 'admin') fetchUsers({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const fetchUsers = async (params = {}) => {
    setLoading(true);
    const queryParams = new URLSearchParams();
    Object.entries({ page: pagination.currentPage, pageSize: pagination.itemsPerPage, ...filters, ...params }).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') queryParams.append(k, v);
    });
    const res = await fetch(`/api/users?${queryParams}`);
    if (res.ok) {
      const body = await res.json();
      if (Array.isArray(body)) {
        // backward compatibility
        setUsers(body);
      } else {
        setUsers(body.users || []);
        if (body.pagination) setPagination(body.pagination);
      }
    } else {
      toast.error('Failed to fetch users');
    }
    setLoading(false);
  };

  const handleAdd = () => {
    setEditingUser(null);
    setForm({ name: '', email: '', password: '' });
    setIsDialogOpen(true);
  };

  const handleEdit = user => {
    setEditingUser(user);
    setForm({ name: user.name, email: user.email, password: '' });
    setIsDialogOpen(true);
  };

  const handleDelete = user => {
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const handleView = user => {
    setViewingUser(user);
    setViewDialogOpen(true);
  };

  const handleFormChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setFormLoading(true);
    try {
      if (editingUser) {
        // Update
        const res = await fetch('/api/users', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingUser.id, ...form }),
        });
        if (res.ok) {
          toast.success('User updated');
          setIsDialogOpen(false);
          fetchUsers();
        } else {
          const err = await res.json();
          toast.error(err.error || 'Failed to update user');
        }
      } else {
        // Create
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
        if (res.ok) {
          toast.success('User created');
          setIsDialogOpen(false);
          fetchUsers();
        } else {
          const err = await res.json();
          toast.error(err.error || 'Failed to create user');
        }
      }
    } finally {
      setFormLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setFormLoading(true);
    const res = await fetch('/api/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userToDelete.id }),
    });
    if (res.ok) {
      toast.success('User deleted');
      setDeleteDialogOpen(false);
      fetchUsers({ page: 1 });
    } else {
      const err = await res.json();
      toast.error(err.error || 'Failed to delete user');
    }
    setFormLoading(false);
  };

  const columns = [
    { header: 'Name', key: 'name' },
    { header: 'Email', key: 'email' },
    { header: 'Created', key: 'createdAt', render: u => new Date(u.createdAt).toLocaleString() },
    { header: 'Updated', key: 'updatedAt', render: u => new Date(u.updatedAt).toLocaleString() },
  ];

  if (session?.user?.role !== 'admin') {
    return (
      <ProtectedPage>
        <div className="p-8 text-center text-red-600 font-bold">Access Denied</div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage>
      <div className="container mx-auto px-4 py-8">
        <DataTable
          title="User Management"
          description="Manage user-role accounts (admin accounts are not shown)"
          data={users}
          columns={columns}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onView={handleView}
          onRowClick={handleView}
          onAdd={handleAdd}
          loading={loading}
          searchable={true}
          onSearchChange={value => {
            setFilters(prev => ({ ...prev, search: value }));
            setPagination(prev => ({ ...prev, currentPage: 1 }));
            fetchUsers({ page: 1, search: value });
          }}
          sortable={true}
          paginated={true}
          pagination={pagination}
          onPageChange={(page) => {
            setPagination(prev => ({ ...prev, currentPage: page }));
            fetchUsers({ page });
          }}
          onPageSizeChange={(pageSize) => {
            setPagination(prev => ({ ...prev, itemsPerPage: pageSize, currentPage: 1 }));
            fetchUsers({ pageSize, page: 1 });
          }}
          emptyMessage="No users found."
          className="shadow-xl"
        />
        <FormDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          title={editingUser ? 'Edit User' : 'Create New User'}
          description={editingUser ? 'Update user details' : 'Add a new user account'}
          onSubmit={handleSubmit}
          isLoading={formLoading}
        >
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="name" className="text-sm font-medium text-gray-700">
                Name
              </label>
              <Input id="name" name="name" value={form.name} onChange={handleFormChange} required />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="email" className="text-sm font-medium text-gray-700">
                Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleFormChange}
                required
              />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <label htmlFor="password" className="text-sm font-medium text-gray-700">
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleFormChange}
                required={!editingUser}
                placeholder={editingUser ? 'Leave blank to keep current password' : ''}
              />
            </div>
          </form>
        </FormDialog>
        <ConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          title="Delete User"
          description={
            userToDelete
              ? `Are you sure you want to delete user "${userToDelete.name}"?`
              : 'Are you sure you want to delete this user?'
          }
          onConfirm={confirmDelete}
          loading={formLoading}
          actionLabel="Delete User"
          actionVariant="destructive"
        />

        {/* View User Dialog */}
        <FormDialog
          open={viewDialogOpen}
          onOpenChange={setViewDialogOpen}
          title={`User Details - ${viewingUser?.name}`}
          description="View user information and details"
          onSubmit={() => setViewDialogOpen(false)}
          isLoading={false}
          isEdit={false}
          isView={true}
          size="lg"
        >
          {viewingUser && (
            <div className="space-y-6">
              {/* Section 1: Basic Information */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">👤 Basic Information</h3>
                  <p className="text-sm text-gray-600 mb-4">User account details and identification</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Full Name</label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-md">
                      <span className="text-gray-900 font-semibold">{viewingUser.name}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-700">Email Address</label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-md">
                      <span className="text-gray-900">{viewingUser.email}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Account Information */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">🔐 Account Information</h3>
                  <p className="text-sm text-gray-600 mb-4">Account role and access details</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">User Role</label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-md">
                      <span className="text-gray-900 capitalize">{viewingUser.role || 'user'}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-700">Account Status</label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-md">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        <span className="text-sm font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full">
                          Active
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Timestamps */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">📅 Timestamps</h3>
                  <p className="text-sm text-gray-600 mb-4">Account creation and update information</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Created Date</label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-md">
                      <span className="text-gray-900">
                        {new Date(viewingUser.createdAt).toLocaleDateString()} at{' '}
                        {new Date(viewingUser.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-700">Last Updated</label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-md">
                      <span className="text-gray-900">
                        {new Date(viewingUser.updatedAt).toLocaleDateString()} at{' '}
                        {new Date(viewingUser.updatedAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </FormDialog>
      </div>
    </ProtectedPage>
  );
}
