const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function cleanupUniqueFields() {
  try {
    console.log('🔍 Checking for employees with null values in unique fields...');

    // Find employees with null values in unique fields
    const employeesWithNulls = await prisma.employee.findMany({
      where: {
        OR: [{ email: null }, { aadhar: null }, { pan: null }],
      },
      select: {
        id: true,
        name: true,
        email: true,
        aadhar: true,
        pan: true,
      },
    });

    console.log(`Found ${employeesWithNulls.length} employees with null values in unique fields:`);
    employeesWithNulls.forEach(emp => {
      console.log(`- ${emp.name}: email=${emp.email}, aadhar=${emp.aadhar}, pan=${emp.pan}`);
    });

    if (employeesWithNulls.length > 0) {
      console.log('\n🧹 Cleaning up null values...');

      // Update all employees to remove null values from unique fields
      const updatePromises = employeesWithNulls.map(employee => {
        const updateData = {};

        // Only update fields that are currently null
        if (employee.email === null) {
          updateData.email = undefined; // This will remove the field
        }
        if (employee.aadhar === null) {
          updateData.aadhar = undefined; // This will remove the field
        }
        if (employee.pan === null) {
          updateData.pan = undefined; // This will remove the field
        }

        return prisma.employee.update({
          where: { id: employee.id },
          data: updateData,
        });
      });

      await Promise.all(updatePromises);
      console.log('✅ Successfully cleaned up null values from unique fields!');
    } else {
      console.log('✅ No employees found with null values in unique fields.');
    }

    // Verify the cleanup
    const remainingNulls = await prisma.employee.findMany({
      where: {
        OR: [{ email: null }, { aadhar: null }, { pan: null }],
      },
      select: {
        id: true,
        name: true,
        email: true,
        aadhar: true,
        pan: true,
      },
    });

    if (remainingNulls.length === 0) {
      console.log('✅ Verification successful: No null values remain in unique fields.');
    } else {
      console.log(`⚠️  Warning: ${remainingNulls.length} employees still have null values.`);
    }
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  } finally {
    await prisma.$disconnect();
  }
}

cleanupUniqueFields();
