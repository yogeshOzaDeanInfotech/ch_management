import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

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
        const { page = 1, pageSize = 10, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

        // Build where clause
        const whereClause = {};
        
        if (search) {
          whereClause.OR = [
            { employeeId: { contains: search, mode: 'insensitive' } },
            { applicantName: { contains: search, mode: 'insensitive' } },
            { emailId: { contains: search, mode: 'insensitive' } },
            { companyName: { contains: search, mode: 'insensitive' } },
            { designation: { contains: search, mode: 'insensitive' } },
            { skillset: { contains: search, mode: 'insensitive' } },
          ];
        }

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(pageSize);
        const take = parseInt(pageSize);

        // Get total count
        const totalCount = await prisma.employeeRepository.count({ where: whereClause });

        // Get employees with pagination and sorting
        const employees = await prisma.employeeRepository.findMany({
          where: whereClause,
          orderBy: {
            [sortBy]: sortOrder,
          },
          skip,
          take,
        });

        // Calculate pagination info
        const totalPages = Math.ceil(totalCount / take);
        const hasNextPage = parseInt(page) < totalPages;
        const hasPreviousPage = parseInt(page) > 1;

        res.status(200).json({
          employees,
          pagination: {
            currentPage: parseInt(page),
            totalPages,
            totalItems: totalCount,
            itemsPerPage: take,
            hasNextPage,
            hasPreviousPage,
          },
        });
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
