const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkDatabase() {
  try {
    console.log('🔍 Checking all employees in database...');

    const allEmployees = await prisma.employee.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        aadhar: true,
        pan: true,
      },
    });

    console.log(`Found ${allEmployees.length} employees:`);
    allEmployees.forEach((emp, index) => {
      console.log(`${index + 1}. ${emp.name}:`);
      console.log(`   - email: ${emp.email || 'null'}`);
      console.log(`   - aadhar: ${emp.aadhar || 'null'}`);
      console.log(`   - pan: ${emp.pan || 'null'}`);
    });

    // Check for duplicate null values
    const nullAadharCount = allEmployees.filter(emp => emp.aadhar === null).length;
    const nullPanCount = allEmployees.filter(emp => emp.pan === null).length;
    const nullEmailCount = allEmployees.filter(emp => emp.email === null).length;

    console.log('\n📊 Null value counts:');
    console.log(`- email: ${nullEmailCount} null values`);
    console.log(`- aadhar: ${nullAadharCount} null values`);
    console.log(`- pan: ${nullPanCount} null values`);

    if (nullAadharCount > 1 || nullPanCount > 1 || nullEmailCount > 1) {
      console.log(
        '\n⚠️  Found multiple null values - this will cause unique constraint violations!'
      );
    }
  } catch (error) {
    console.error('❌ Error checking database:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkDatabase();
