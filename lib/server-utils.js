import { prisma } from './prisma';

export async function generateStudentId() {
  const last = await prisma.student.findFirst({
    orderBy: { studentId: 'desc' },
    select: { studentId: true },
  });

  let lastNumber = 0;
  if (last && last.studentId) {
    lastNumber = parseInt(last.studentId.replace(/^EMP/, ''), 10);
  }

  return `EMP${String(lastNumber + 1).padStart(4, '0')}`;
}

