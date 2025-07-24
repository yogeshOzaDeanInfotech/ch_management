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
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    if (session?.user?.role === 'admin') fetchUsers();
  }, [session]);

  const fetchUsers = async () => {
    setLoading(true);
    const res = await fetch('/api/users');
    if (res.ok) {
      setUsers(await res.json());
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
      fetchUsers();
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
          onAdd={handleAdd}
          loading={loading}
          searchable={true}
          sortable={true}
          paginated={true}
          pageSize={10}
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
      </div>
    </ProtectedPage>
  );
}
