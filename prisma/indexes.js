/**
 * MongoDB Index Creation Script
 * Run this script to create indexes for optimal query performance
 * 
 * Usage: node prisma/indexes.js
 */

import { prisma } from '../lib/prisma.js';

async function createIndexes() {
  console.log('Creating MongoDB indexes...');

  try {
    // Student indexes
    await prisma.$runCommandRaw({
      createIndexes: 'students',
      indexes: [
        { key: { studentId: 1 }, name: 'studentId_idx', unique: true },
        { key: { email: 1 }, name: 'email_idx', sparse: true },
        { key: { departmentId: 1, name: 1 }, name: 'dept_name_idx' },
        { key: { name: 'text', email: 'text', mobile: 'text' }, name: 'text_search_idx' },
        { key: { createdAt: -1 }, name: 'created_idx' },
      ],
    });
    console.log('✓ Student indexes created');

    // Cheque indexes
    await prisma.$runCommandRaw({
      createIndexes: 'cheques',
      indexes: [
        { key: { chequeNo: 1 }, name: 'chequeNo_idx', unique: true },
        { key: { allocatedStudentId: 1, status: 1 }, name: 'student_status_idx' },
        { key: { status: 1, issueDate: -1 }, name: 'status_date_idx' },
        { key: { serviceProviderId: 1, status: 1 }, name: 'provider_status_idx' },
        { key: { issueDate: -1 }, name: 'issue_date_idx' },
        { key: { amount: 1 }, name: 'amount_idx' },
        { key: { createdAt: -1 }, name: 'created_idx' },
        { key: { chequeNo: 'text', additionalNotes: 'text' }, name: 'text_search_idx' },
      ],
    });
    console.log('✓ Cheque indexes created');

    // Department indexes
    await prisma.$runCommandRaw({
      createIndexes: 'departments',
      indexes: [
        { key: { name: 1 }, name: 'name_idx', unique: true },
      ],
    });
    console.log('✓ Department indexes created');

    // Service Provider indexes
    await prisma.$runCommandRaw({
      createIndexes: 'service_providers',
      indexes: [
        { key: { name: 1 }, name: 'name_idx', unique: true },
      ],
    });
    console.log('✓ Service Provider indexes created');

    // Expense indexes
    await prisma.$runCommandRaw({
      createIndexes: 'expenses',
      indexes: [
        { key: { billNo: 1 }, name: 'billNo_idx', unique: true },
        { key: { expenseType: 1, date: -1 }, name: 'type_date_idx' },
        { key: { date: -1 }, name: 'date_idx' },
        { key: { amount: 1 }, name: 'amount_idx' },
      ],
    });
    console.log('✓ Expense indexes created');

    // Employee Repository indexes
    await prisma.$runCommandRaw({
      createIndexes: 'employee_repository',
      indexes: [
        { key: { employeeId: 1 }, name: 'employeeId_idx', unique: true },
        { key: { companyName: 1 }, name: 'company_idx' },
        { key: { dateOfJoining: -1 }, name: 'join_date_idx' },
        { key: { applicantName: 'text', emailId: 'text', skillset: 'text' }, name: 'text_search_idx' },
      ],
    });
    console.log('✓ Employee Repository indexes created');

    // Audit Log indexes
    await prisma.$runCommandRaw({
      createIndexes: 'audit_logs',
      indexes: [
        { key: { adminId: 1, timestamp: -1 }, name: 'admin_time_idx' },
        { key: { entityType: 1, entityId: 1 }, name: 'entity_idx' },
        { key: { action: 1, timestamp: -1 }, name: 'action_time_idx' },
        { key: { timestamp: -1 }, name: 'timestamp_idx' },
      ],
    });
    console.log('✓ Audit Log indexes created');

    console.log('\n✅ All indexes created successfully!');
  } catch (error) {
    console.error('❌ Error creating indexes:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Check if indexes exist
async function checkIndexes() {
  console.log('\nChecking existing indexes...\n');

  const collections = [
    'students',
    'cheques',
    'departments',
    'service_providers',
    'expenses',
    'employee_repository',
    'audit_logs',
  ];

  for (const collection of collections) {
    try {
      const indexes = await prisma.$runCommandRaw({
        listIndexes: collection,
      });
      
      console.log(`${collection}:`);
      if (indexes.cursor && indexes.cursor.firstBatch) {
        indexes.cursor.firstBatch.forEach(index => {
          console.log(`  - ${index.name}: ${JSON.stringify(index.key)}`);
        });
      }
      console.log('');
    } catch (error) {
      console.log(`${collection}: No indexes found\n`);
    }
  }
}

// Run based on command line argument
const command = process.argv[2];

if (command === 'check') {
  checkIndexes();
} else {
  createIndexes();
}