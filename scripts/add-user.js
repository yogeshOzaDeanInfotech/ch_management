const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function addUser() {
  try {
    console.log('🔐 Adding new user...');

    const email = 'Dinu.prajapati@gmail.com';
    const password = 'Dinesh@123';
    const name = 'Dinu Prajapati';

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      console.log('❌ User already exists with this email:', email);
      return;
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create the user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
    });

    console.log('✅ User created successfully!');
    console.log('📧 Email:', user.email);
    console.log('👤 Name:', user.name);
    console.log('🆔 User ID:', user.id);
    console.log('\n🔑 Login credentials:');
    console.log('Email: Dinu.prajapati@gmail.com');
    console.log('Password: Dinesh@123');
  } catch (error) {
    console.error('❌ Error creating user:', error);
  } finally {
    await prisma.$disconnect();
  }
}

addUser();
