import React, { useState } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import {
    LayoutDashboard,
    Building2,
    Users,
    Receipt,
    Menu,
    X,
    LogOut,
    User,
} from "lucide-react";
import { cn } from "../../lib/utils";

const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Departments", href: "/departments", icon: Building2 },
    { name: "Employees", href: "/employees", icon: Users },
    { name: "Cheques", href: "/cheques", icon: Receipt },
];

export default function Layout({ children }) {
    const { data: session } = useSession();
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleSignOut = async () => {
        await signOut({ callbackUrl: "/auth/signin" });
    };

    const NavLinks = () => (
        <nav className="flex-1 space-y-1 px-2 py-4">
            {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = router.pathname === item.href;
                return (
                    <Link
                        key={item.name}
                        href={item.href}
                        className={cn(
                            "group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors",
                            isActive
                                ? "bg-blue-100 text-blue-700"
                                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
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
            <div
                className={cn(
                    "fixed inset-0 z-50 lg:hidden",
                    sidebarOpen ? "block" : "hidden"
                )}
            >
                <div
                    className="fixed inset-0 bg-gray-600 bg-opacity-75"
                    onClick={() => setSidebarOpen(false)}
                />
                <div className="fixed inset-y-0 left-0 flex w-64 flex-col bg-white shadow-xl">
                    <div className="flex h-16 items-center justify-between px-4 border-b">
                        <h1 className="text-xl font-semibold">
                            Cheque Management
                        </h1>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSidebarOpen(false)}
                        >
                            <X className="h-6 w-6" />
                        </Button>
                    </div>
                    <NavLinks />
                    <div className="p-4 border-t">
                        <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={handleSignOut}
                        >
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
                        <h1 className="text-xl font-semibold">
                            Cheque Management
                        </h1>
                    </div>
                    <NavLinks />
                    <div className="p-4 border-t">
                        <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={handleSignOut}
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Sign out
                        </Button>
                    </div>
                </div>
            </div>

            {/* Main content */}
            <div className="lg:pl-64">
                {/* Mobile menu button */}
                <div className="lg:hidden flex items-center p-4">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setSidebarOpen(true)}
                    >
                        <Menu className="h-6 w-6" />
                    </Button>
                </div>

                <main className="min-h-screen bg-gray-50 p-4 lg:p-8">
                    {children}
                </main>
            </div>
        </div>
    );
}
