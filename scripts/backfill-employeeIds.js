import { PrismaClient } from "@prisma/client";
import { generateEmployeeId } from "../lib/utils.js";

const prisma = new PrismaClient();

async function main() {
    console.log("🔨 Backfilling missing employeeId…");

    // Find all employees missing an employeeId
    const missing = await prisma.employee.findMany({
        where: { employeeId: null },
        select: { id: true },
    });

    console.log(`Found ${missing.length} employees to backfill.`);

    for (const { id } of missing) {
        const newEmpId = await generateEmployeeId();
        await prisma.employee.update({
            where: { id },
            data: { employeeId: newEmpId },
        });
        console.log(` • ${id} → ${newEmpId}`);
    }

    console.log("✅ Backfill complete.");
}

main()
    .catch((e) => {
        console.error("❌ Backfill error:", e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
