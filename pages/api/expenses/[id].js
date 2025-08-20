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

  if (!id) {
    return res.status(400).json({ error: 'Expense ID is required' });
  }

  switch (method) {
    case 'GET':
      try {
        const expense = await prisma.expense.findUnique({
          where: { id },
        });

        if (!expense) {
          return res.status(404).json({ error: 'Expense not found' });
        }

        res.status(200).json(expense);
      } catch (error) {
        console.error('Error fetching expense:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'PUT':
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

        // Check if expense exists
        const existingExpense = await prisma.expense.findUnique({
          where: { id },
        });

        if (!existingExpense) {
          return res.status(404).json({ error: 'Expense not found' });
        }

        const updatedExpense = await prisma.expense.update({
          where: { id },
          data: {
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
          AUDIT_ACTIONS.UPDATE,
          ENTITY_TYPES.EXPENSE,
          updatedExpense.id,
          {
            billNo: updatedExpense.billNo,
            expenseType: updatedExpense.expenseType,
            amount: updatedExpense.amount,
          }
        );

        res.status(200).json(updatedExpense);
      } catch (error) {
        console.error('Error updating expense:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    case 'DELETE':
      try {
        // Check if expense exists
        const existingExpense = await prisma.expense.findUnique({
          where: { id },
        });

        if (!existingExpense) {
          return res.status(404).json({ error: 'Expense not found' });
        }

        // Create audit log before deletion
        await createAuditLog(
          session.user.id,
          AUDIT_ACTIONS.DELETE,
          ENTITY_TYPES.EXPENSE,
          existingExpense.id,
          {
            billNo: existingExpense.billNo,
            expenseType: existingExpense.expenseType,
            amount: existingExpense.amount,
          }
        );

        await prisma.expense.delete({
          where: { id },
        });

        res.status(200).json({ message: 'Expense deleted successfully' });
      } catch (error) {
        console.error('Error deleting expense:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
      break;

    default:
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
