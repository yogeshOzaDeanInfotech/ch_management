import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { prisma } from '../../../lib/prisma';
import { createAuditLog, AUDIT_ACTIONS, ENTITY_TYPES } from '../../../lib/audit';
import { cache, cacheKeyFromRequest } from '../../../lib/cache';
import { ensureSortParams, getPaginationParams, buildPaginationMeta } from '../../../lib/api-helpers';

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
        const { search, expenseType } = req.query;
        const { page, pageSize, skip, take } = getPaginationParams(req.query);
        const { sortBy, sortOrder } = ensureSortParams(
          req.query.sortBy || 'date',
          req.query.sortOrder || 'desc',
          ['billNo', 'expenseType', 'billCategory', 'date', 'amount', 'quantity', 'createdAt', 'updatedAt'],
          'date'
        );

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

        const cacheKey = cacheKeyFromRequest(req, `expenses:${page}:${pageSize}:${sortBy}:${sortOrder}:${search || ''}:${expenseType || ''}`);
        const result = await cache.wrap(cacheKey, 10000, async () => {
          const [totalCount, expenses] = await prisma.$transaction([
            prisma.expense.count({ where: whereClause }),
            prisma.expense.findMany({
              where: whereClause,
              select: {
                id: true,
                billNo: true,
                expenseType: true,
                billCategory: true,
                date: true,
                amount: true,
                quantity: true,
                gstNo: true,
                gstAmount: true,
                remarks: true,
                // attachments intentionally omitted from list for perf; fetch on demand by id
                createdAt: true,
                updatedAt: true,
              },
              orderBy: { [sortBy]: sortOrder },
              skip,
              take,
            }),
          ]);
          return { expenses, pagination: buildPaginationMeta(totalCount, page, pageSize) };
        });

        res.status(200).json(result);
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
