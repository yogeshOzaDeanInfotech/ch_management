import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { method } = req;
  const { id } = req.query;

  switch (method) {
    case 'GET':
      try {
        const employee = await prisma.employeeRepository.findUnique({
          where: { id },
        });

        if (!employee) {
          return res.status(404).json({ error: 'Employee not found' });
        }

        res.status(200).json(employee);
      } catch (error) {
        console.error('Error fetching employee:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'PUT':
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

        const employee = await prisma.employeeRepository.update({
          where: { id },
          data: {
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
          AUDIT_ACTIONS.UPDATE,
          ENTITY_TYPES.EMPLOYEE_REPOSITORY,
          employee.id,
          {
            employeeId: employee.employeeId,
            applicantName: employee.applicantName,
            companyName: employee.companyName,
          }
        );

        res.status(200).json(employee);
      } catch (error) {
        console.error('Error updating employee:', error);
        if (error.code === 'P2025') {
          return res.status(404).json({ error: 'Employee not found' });
        }
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'DELETE':
      try {
        const employee = await prisma.employeeRepository.findUnique({
          where: { id },
        });

        if (!employee) {
          return res.status(404).json({ error: 'Employee not found' });
        }

        await prisma.employeeRepository.delete({
          where: { id },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.DELETE,
          ENTITY_TYPES.EMPLOYEE_REPOSITORY,
          id,
          {
            employeeId: employee.employeeId,
            applicantName: employee.applicantName,
            companyName: employee.companyName,
          }
        );

        res.status(200).json({ message: 'Employee deleted successfully' });
      } catch (error) {
        console.error('Error deleting employee:', error);
        if (error.code === 'P2025') {
          return res.status(404).json({ error: 'Employee not found' });
        }
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
