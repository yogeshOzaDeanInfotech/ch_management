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

export function formatDateTime(date) {
    return new Date(date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
}

export function formatCurrency(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "decimal",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount) + " Rs";
}

export async function generateStudentId() {
    const last = await prisma.student.findFirst({
        orderBy: { studentId: "desc" },
        select: { studentId: true },
    });

    let lastNumber = 0;
    if (last && last.studentId) {
        // Handle both EMP and STD prefixes, extract only the numeric part
        const numericPart = last.studentId.replace(/^(EMP|STD)/, "");
        lastNumber = parseInt(numericPart, 10);
    }

    return `STD${String(lastNumber + 1).padStart(4, "0")}`;
}
