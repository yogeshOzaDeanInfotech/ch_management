import React, { useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import {
  LayoutDashboard,
  Building2,
  Users,
  Receipt,
  Menu,
  X,
  LogOut,
  User,
  Briefcase,
  Activity,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { name: 'Departments', href: '/departments', icon: Building2, roles: ['admin', 'user'] },
  { name: 'Employees', href: '/employees', icon: Users, roles: ['admin', 'user'] },
  { name: 'Cheques', href: '/cheques', icon: Receipt, roles: ['admin', 'user'] },
  { name: 'Service Providers', href: '/service-providers', icon: Briefcase, roles: ['admin'] },
  { name: 'Activity Logs', href: '/activity-logs', icon: Activity, roles: ['admin', 'user'] },
  { name: 'User Management', href: '/admin/users', icon: User, roles: ['admin'] },
];

export default function Layout({ children }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    if (session?.user?.id) {
      try {
        await fetch('/api/auth/audit-logout', { method: 'POST' });
      } catch (e) {
        // Logging failure should not block sign out
        console.error('Failed to log logout event', e);
      }
    }
    await signOut({ callbackUrl: '/auth/signin' });
  };

  const NavLinks = () => (
    <nav className="flex-1 space-y-1 px-2 py-4">
      {navigation
        .filter(item => {
          // Only show items for which the user's role is allowed
          if (!session?.user?.role) return false;
          return item.roles.includes(session.user.role);
        })
        .map(item => {
          const Icon = item.icon;
          const isActive = router.pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors',
                isActive
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon className="mr-3 h-5 w-5" />
              {item.name}
            </Link>
          );
        })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile sidebar */}
      <div className={cn('fixed inset-0 z-50 lg:hidden', sidebarOpen ? 'block' : 'hidden')}>
        <div
          className="fixed inset-0 bg-gray-600 bg-opacity-75"
          onClick={() => setSidebarOpen(false)}
        />
        <div className="fixed inset-y-0 left-0 flex w-64 flex-col bg-white shadow-xl">
          <div className="flex h-16 items-center justify-between px-4 border-b">
            <div className="flex items-center justify-center  flex-1">
              <img src="/Logo.png" alt="NWS Logo" className="h-12 w-28" />
            </div>
            <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
              <X className="h-6 w-6" />
            </Button>
          </div>
          <NavLinks />
          <div className="p-4 border-t">
            <Button variant="secondary" className="w-full justify-start" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r bg-white">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-16 items-center px-4 border-b">
            <div className="flex items-center justify-center  w-full">
              <img src="/Logo.png" alt="NWS Logo" className="h-12 w-28" />
            </div>
          </div>
          <NavLinks />
          <div className="p-4 border-t">
            <Button variant="secondary" className="w-full justify-start" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:ml-64">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-8 h-16 shadow-sm">
          {/* Global Search */}
          <div className="flex-1 max-w-xl">
            <input
              type="text"
              placeholder="Search menu, employees, departments..."
              className="w-full px-4 py-2 rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              // TODO: Implement search logic
            />
          </div>
          {/* User Info */}
          {session?.user && (
            <div className="flex items-center gap-4 ml-6">
              <div className="text-right">
                <div className="font-semibold text-gray-900">{session.user.name}</div>
                <div className="text-xs text-gray-500">
                  {session.user.role} &bull; {session.user.email}
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-700 uppercase">
                {session.user.name?.[0] || 'U'}
              </div>
            </div>
          )}
        </div>
        {/* Mobile menu button */}
        <div className="lg:hidden flex items-center p-4">
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-6 w-6" />
          </Button>
        </div>
        <main className="min-h-screen bg-gray-50 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
