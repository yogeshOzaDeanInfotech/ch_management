const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
    console.log("🌱 Seeding database...");

    // Create admin user
    const hashedPassword = await bcrypt.hash("admin123", 10);

    const admin = await prisma.user.upsert({
        where: { email: "admin@example.com" },
        update: {},
        create: {
            name: "Admin User",
            email: "admin@example.com",
            password: hashedPassword,
        },
    });

    console.log("✅ Admin user created:", admin.email);

    // Create departments
    const departments = [
        { name: "Human Resources" },
        { name: "Finance" },
        { name: "Information Technology" },
        { name: "Marketing" },
        { name: "Operations" },
    ];

    const createdDepartments = [];
    for (const dept of departments) {
        const department = await prisma.department.upsert({
            where: { name: dept.name },
            update: {},
            create: dept,
        });
        createdDepartments.push(department);
    }

    console.log("✅ Departments created:", createdDepartments.length);

    // Create employees
    const employees = [
        {
            name: "John Smith",
            email: "john.smith@example.com",
            mobile: "+1234567890",
            doj: new Date("2023-01-15"),
            skills: "JavaScript, React, Node.js",
            aadhar: "123456789012",
            pan: "ABCDE1234F",
            qualification: "Bachelor in Computer Science",
            post: "Software Developer",
            departmentId: createdDepartments[2].id, // IT
        },
        {
            name: "Sarah Johnson",
            email: "sarah.johnson@example.com",
            mobile: "+1234567891",
            doj: new Date("2023-02-01"),
            skills: "Accounting, Financial Analysis",
            aadhar: "234567890123",
            pan: "BCDEF2345G",
            qualification: "MBA Finance",
            post: "Financial Analyst",
            departmentId: createdDepartments[1].id, // Finance
        },
        {
            name: "Michael Brown",
            email: "michael.brown@example.com",
            mobile: "+1234567892",
            doj: new Date("2023-03-10"),
            skills: "Recruitment, Employee Relations",
            aadhar: "345678901234",
            pan: "CDEFG3456H",
            qualification: "Masters in HR",
            post: "HR Manager",
            departmentId: createdDepartments[0].id, // HR
        },
        {
            name: "Emily Davis",
            email: "emily.davis@example.com",
            mobile: "+1234567893",
            doj: new Date("2023-04-05"),
            skills: "Digital Marketing, SEO",
            aadhar: "456789012345",
            pan: "DEFGH4567I",
            qualification: "Bachelor in Marketing",
            post: "Marketing Specialist",
            departmentId: createdDepartments[3].id, // Marketing
        },
        {
            name: "David Wilson",
            email: "david.wilson@example.com",
            mobile: "+1234567894",
            doj: new Date("2023-05-20"),
            skills: "Operations Management, Logistics",
            aadhar: "567890123456",
            pan: "EFGHI5678J",
            qualification: "Bachelor in Operations",
            post: "Operations Manager",
            departmentId: createdDepartments[4].id, // Operations
        },
    ];

    const createdEmployees = [];
    for (const [index, emp] of employees.entries()) {
        const employee = await prisma.employee.upsert({
            where: { email: emp.email },
            update: {},
            create: {
                ...emp,
                employeeId: `EMP${String(index + 1).padStart(4, "0")}`,
            },
        });
        createdEmployees.push(employee);
    }

    console.log("✅ Employees created:", createdEmployees.length);

    // Create sample cheques
    const cheques = [
        {
            chequeNo: "CHQ001",
            amount: 5000.0,
            payeeName: "Office Supplies Ltd",
            bankName: "State Bank",
            issueDate: new Date("2024-01-15"),
            status: "PASS",
            allocatedEmployeeId: createdEmployees[0].id,
        },
        {
            chequeNo: "CHQ002",
            amount: 12000.0,
            payeeName: "Tech Solutions Inc",
            bankName: "City Bank",
            issueDate: new Date("2024-01-20"),
            status: "HOLD",
            allocatedEmployeeId: createdEmployees[1].id,
        },
        {
            chequeNo: "CHQ003",
            amount: 8500.0,
            payeeName: "Marketing Agency",
            bankName: "National Bank",
            issueDate: new Date("2024-01-25"),
            status: "REVERT",
            allocatedEmployeeId: createdEmployees[3].id,
        },
        {
            chequeNo: "CHQ004",
            amount: 3200.0,
            payeeName: "Utility Services",
            bankName: "Regional Bank",
            issueDate: new Date("2024-02-01"),
            status: "CANCELLED",
            allocatedEmployeeId: createdEmployees[4].id,
        },
        {
            chequeNo: "CHQ005",
            amount: 15000.0,
            payeeName: "Equipment Rental",
            bankName: "State Bank",
            issueDate: new Date("2024-02-10"),
            status: "PASS",
            allocatedEmployeeId: createdEmployees[2].id,
        },
        {
            chequeNo: "CHQ006",
            amount: 7500.0,
            payeeName: "Consulting Services",
            bankName: "City Bank",
            issueDate: new Date("2024-02-15"),
            status: "HOLD",
            allocatedEmployeeId: createdEmployees[0].id,
        },
    ];

    const createdCheques = [];
    for (const cheque of cheques) {
        const createdCheque = await prisma.cheque.upsert({
            where: { chequeNo: cheque.chequeNo },
            update: {},
            create: cheque,
        });
        createdCheques.push(createdCheque);
    }

    console.log("✅ Cheques created:", createdCheques.length);

    // Create sample audit logs
    await prisma.auditLog.create({
        data: {
            adminId: admin.id,
            action: "CREATE",
            entityType: "DEPARTMENT",
            entityId: createdDepartments[0].id,
            details: JSON.stringify({ name: createdDepartments[0].name }),
        },
    });

    console.log("✅ Sample audit log created");

    console.log("🎉 Database seeding completed!");
    console.log("\n📋 Login credentials:");
    console.log("Email: admin@example.com");
    console.log("Password: admin123");
}

main()
    .catch((e) => {
        console.error("❌ Error seeding database:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
