import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';

// Generate bill number starting from 00001
const generateBillNo = async () => {
  const lastExpense = await prisma.expense.findFirst({
    orderBy: { billNo: 'desc' },
  });

  if (!lastExpense) {
    return '00001';
  }

  const lastNumber = parseInt(lastExpense.billNo);
  const nextNumber = lastNumber + 1;
  return nextNumber.toString().padStart(5, '0');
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
        const { page = 1, pageSize = 10, search, expenseType, sortBy = 'date', sortOrder = 'desc' } = req.query;

        // Build where clause
        const whereClause = {};
        
        if (search) {
          whereClause.OR = [
            { billNo: { contains: search, mode: 'insensitive' } },
            { billCategory: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
          ];
        }

        if (expenseType && expenseType !== 'all') {
          whereClause.expenseType = expenseType;
        }

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(pageSize);
        const take = parseInt(pageSize);

        // Get total count
        const totalCount = await prisma.expense.count({ where: whereClause });

        // Get expenses with pagination and sorting
        const expenses = await prisma.expense.findMany({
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
          expenses,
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
        console.error('Error fetching expenses:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'POST':
      try {
        const {
          expenseType,
          billCategory,
          date,
          amount,
          quantity,
          gstNo,
          gstAmount,
          remarks,
          attachments,
        } = req.body;

        if (!expenseType || !billCategory || !date || !amount || !quantity) {
          return res.status(400).json({ 
            error: 'Expense type, bill category, date, amount, and quantity are required' 
          });
        }

        const billNo = await generateBillNo();

        const expense = await prisma.expense.create({
          data: {
            billNo,
            expenseType,
            billCategory: billCategory.trim(),
            date: new Date(date),
            amount: parseFloat(amount),
            quantity: parseInt(quantity),
            gstNo: gstNo?.trim() || null,
            gstAmount: gstAmount ? parseFloat(gstAmount) : null,
            remarks: remarks?.trim() || null,
            attachments: attachments || null,
          },
        });

        // Create audit log
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.CREATE,
          ENTITY_TYPES.EXPENSE,
          expense.id,
          {
            billNo: expense.billNo,
            expenseType: expense.expenseType,
            amount: expense.amount,
          }
        );

        res.status(201).json(expense);
      } catch (error) {
        console.error('Error creating expense:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
