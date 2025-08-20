import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';
import { cache, cacheKeyFromRequest } from '../../../lib/cache';
import { ensureSortParams, getPaginationParams, buildPaginationMeta } from '../../../lib/api-helpers';

// Generate employee ID starting from EMP0001
const generateEmployeeId = async () => {
  const lastEmployee = await prisma.employeeRepository.findFirst({
    orderBy: { employeeId: 'desc' },
  });

  if (!lastEmployee) {
    return 'EMP0001';
  }

  const lastNumber = parseInt(lastEmployee.employeeId.replace('EMP', ''));
  const nextNumber = lastNumber + 1;
  return `EMP${nextNumber.toString().padStart(4, '0')}`;
};

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { method } = req;

  switch (method) {
    case 'GET':
      try {
        const { page, pageSize, skip, take } = getPaginationParams(req.query);
        const { sortBy, sortOrder } = ensureSortParams(
          req.query.sortBy || 'createdAt',
          req.query.sortOrder || 'desc',
          [
            'employeeId', 'applicantName', 'emailId', 'companyName', 'designation', 'dateOfJoining',
            'createdAt', 'updatedAt'
          ],
          'createdAt'
        );

        // Build where clause
        const whereClause = {};
        if (req.query.search) {
          const search = req.query.search;
          whereClause.OR = [
            { employeeId: { contains: search, mode: 'insensitive' } },
            { applicantName: { contains: search, mode: 'insensitive' } },
            { emailId: { contains: search, mode: 'insensitive' } },
            { companyName: { contains: search, mode: 'insensitive' } },
            { designation: { contains: search, mode: 'insensitive' } },
            { skillset: { contains: search, mode: 'insensitive' } },
          ];
        }

        const cacheKey = cacheKeyFromRequest(req, `employees:${page}:${pageSize}:${sortBy}:${sortOrder}`);
        const result = await cache.wrap(cacheKey, 10000, async () => {
          const [totalCount, employees] = await prisma.$transaction([
            prisma.employeeRepository.count({ where: whereClause }),
            prisma.employeeRepository.findMany({
              where: whereClause,
              select: {
                id: true,
                employeeId: true,
                applicantName: true,
                contactNumber: true,
                emailId: true,
                companyName: true,
                skillset: true,
                designation: true,
                dateOfJoining: true,
                dateOfRelieving: true,
                remunerations: true,
                reportedTo: true,
                reasonForLeaving: true,
                exitFormalitiesStatus: true,
                createdAt: true,
                updatedAt: true,
              },
              orderBy: { [sortBy]: sortOrder },
              skip,
              take,
            }),
          ]);
          return { employees, pagination: buildPaginationMeta(totalCount, page, pageSize) };
        });

        res.status(200).json(result);
      } catch (error) {
        console.error('Error fetching employees:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'POST':
      try {
        const {
          applicantName,
          contactNumber,
          emailId,
          companyName,
          skillset,
          designation,
          dateOfJoining,
          dateOfRelieving,
          remunerations,
          reportedTo,
          reasonForLeaving,
          exitFormalitiesStatus,
        } = req.body;

        // Validate required fields
        if (!applicantName || !contactNumber || !emailId || !companyName || 
            !skillset || !designation || !dateOfJoining || !remunerations || 
            !reportedTo || !reasonForLeaving) {
          return res.status(400).json({ 
            error: 'All fields are mandatory except Date of Relieving and Exit Formalities Status' 
          });
        }

        // Validate reason for leaving length (50-60 characters)
        if (reasonForLeaving.length < 50 || reasonForLeaving.length > 60) {
          return res.status(400).json({ 
            error: 'Reason for leaving must be between 50-60 characters' 
          });
        }

        const employeeId = await generateEmployeeId();

        const employee = await prisma.employeeRepository.create({
          data: {
            employeeId,
            applicantName: applicantName.trim(),
            contactNumber: contactNumber.trim(),
            emailId: emailId.trim(),
            companyName: companyName.trim(),
            skillset: skillset.trim(),
            designation: designation.trim(),
            dateOfJoining: new Date(dateOfJoining),
            dateOfRelieving: dateOfRelieving ? new Date(dateOfRelieving) : null,
            remunerations: remunerations.trim(),
            reportedTo: reportedTo.trim(),
            reasonForLeaving: reasonForLeaving.trim(),
            exitFormalitiesStatus: exitFormalitiesStatus || false,
          },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.CREATE,
          ENTITY_TYPES.EMPLOYEE_REPOSITORY,
          employee.id,
          {
            employeeId: employee.employeeId,
            applicantName: employee.applicantName,
            companyName: employee.companyName,
          }
        );

        res.status(201).json(employee);
      } catch (error) {
        console.error('Error creating employee:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
