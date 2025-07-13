import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { prisma } from "./prisma.js";

export function cn(...inputs) {
    return twMerge(clsx(inputs));
}

export function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export function formatCurrency(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
    }).format(amount);
}

export async function generateEmployeeId() {
    const last = await prisma.employee.findFirst({
        orderBy: { employeeId: "desc" },
        select: { employeeId: true },
    });
    const lastNumber = last
        ? parseInt(last.employeeId.replace(/^EMP/, ""), 10)
        : 0;
    return `EMP${String(lastNumber + 1).padStart(4, "0")}`;
}
